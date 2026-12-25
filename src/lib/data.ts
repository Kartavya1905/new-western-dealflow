import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { classify, type Attention } from "@/domain/attention";
import { STAGES } from "@/domain/stages";
import { createClient } from "./supabase";

export type Viewer = { id: string; fullName: string; role: "agent" | "manager" };

const profileRow = z.object({ id: z.string(), full_name: z.string(), role: z.enum(["agent", "manager"]) });

/** The verified user and the role stored in the database, or null. */
export const findViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return null;
  const { data, error } = await supabase
    .from("profiles").select("id, full_name, role").eq("id", auth.claims.sub).maybeSingle();
  if (error) throw new Error(`Loading profile failed (${error.code})`);
  if (!data) return null;
  const row = profileRow.parse(data);
  return { id: row.id, fullName: row.full_name, role: row.role };
});

export async function requireViewer(): Promise<Viewer> {
  return (await findViewer()) ?? redirect("/login");
}

/** One clock per request, so two parts of a page can never disagree about today. */
export const requestTime = cache(() => new Date());

const dealRow = z.object({
  id: z.string(),
  owner_id: z.string(),
  property_reference: z.string(),
  property_address: z.string(),
  city: z.string(),
  state: z.string(),
  zip: z.string(),
  property_type: z.string(),
  beds: z.number(),
  baths: z.number(),
  sqft: z.number(),
  seller_name: z.string(),
  asking_price: z.number(),
  estimated_deal_value: z.number(),
  stage: z.enum(STAGES),
  stage_entered_at: z.string(),
  next_action: z.string().nullable(),
  next_action_due_at: z.string().nullable(),
  expected_close_on: z.string().nullable(),
  last_activity_at: z.string(),
  owner: z.object({ full_name: z.string() }),
});

const DEAL_COLUMNS =
  "id, owner_id, property_reference, property_address, city, state, zip, property_type, beds, baths, sqft, " +
  "seller_name, asking_price, estimated_deal_value, stage, stage_entered_at, next_action, next_action_due_at, " +
  "expected_close_on, last_activity_at, owner:profiles!owner_id(full_name)";

function toDeal(raw: unknown, now: Date) {
  const r = dealRow.parse(raw);
  const deal = {
    id: r.id,
    ownerId: r.owner_id,
    ownerName: r.owner.full_name,
    propertyReference: r.property_reference,
    address: r.property_address,
    city: r.city,
    state: r.state,
    zip: r.zip,
    propertyType: r.property_type,
    beds: r.beds,
    baths: r.baths,
    sqft: r.sqft,
    sellerName: r.seller_name,
    askingPrice: r.asking_price,
    estimatedDealValue: r.estimated_deal_value,
    stage: r.stage,
    stageEnteredAt: r.stage_entered_at,
    nextAction: r.next_action,
    nextActionDueAt: r.next_action_due_at,
    expectedCloseOn: r.expected_close_on,
    lastActivityAt: r.last_activity_at,
  };
  const attention: Attention = classify(deal, now);
  return { ...deal, attention };
}
export type Deal = ReturnType<typeof toDeal>;

const PAGE = 1000;

/** Every deal this viewer may see. RLS decides; the agent filter only states intent. */
export const listDeals = cache(async (): Promise<Deal[]> => {
  const viewer = await requireViewer();
  const supabase = await createClient();
  const now = requestTime();
  const deals: Deal[] = [];
  // The API caps a response at 1000 rows. Without paging, totals would go quietly wrong.
  for (let from = 0; ; from += PAGE) {
    let query = supabase.from("deals").select(DEAL_COLUMNS).order("property_reference").range(from, from + PAGE - 1);
    if (viewer.role === "agent") query = query.eq("owner_id", viewer.id);
    const { data, error } = await query;
    if (error) throw new Error(`Loading deals failed (${error.code})`);
    deals.push(...data.map((row) => toDeal(row, now)));
    if (data.length < PAGE) return deals;
  }
});

const activityRow = z.object({
  id: z.number(),
  activity_type: z.enum(["DEAL_CREATED", "STAGE_CHANGED", "NOTE_ADDED", "FOLLOW_UP_SCHEDULED", "FOLLOW_UP_COMPLETED"]),
  note: z.string().nullable(),
  previous_stage: z.enum(STAGES).nullable(),
  new_stage: z.enum(STAGES).nullable(),
  created_at: z.string(),
  actor: z.object({ full_name: z.string() }).nullable(),
});
export type Activity = z.infer<typeof activityRow>;

export async function getDeal(id: string): Promise<{ deal: Deal; activities: Activity[] } | null> {
  await requireViewer();
  if (!z.guid().safeParse(id).success) return null;
  const supabase = await createClient();
  const [deal, activities] = await Promise.all([
    supabase.from("deals").select(DEAL_COLUMNS).eq("id", id).maybeSingle(),
    supabase
      .from("deal_activities")
      .select("id, activity_type, note, previous_stage, new_stage, created_at, actor:profiles!actor_id(full_name)")
      .eq("deal_id", id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(200),
  ]);
  if (deal.error) throw new Error(`Loading deal failed (${deal.error.code})`);
  if (activities.error) throw new Error(`Loading history failed (${activities.error.code})`);
  if (!deal.data) return null;
  return { deal: toDeal(deal.data, requestTime()), activities: z.array(activityRow).parse(activities.data) };
}
