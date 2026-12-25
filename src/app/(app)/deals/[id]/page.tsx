import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompleteFollowUp, MoveStage, NoteForm, ScheduleFollowUp } from "@/components/deal-forms";
import { Flags } from "@/components/deal-bits";
import { STALE_AFTER_DAYS } from "@/domain/attention";
import { isActive, STAGE_LABELS } from "@/domain/stages";
import { addDays, businessDay, daysBetween } from "@/domain/time";
import { getDeal, requestTime, requireViewer, type Activity } from "@/lib/data";
import { days, formatDay, formatInstant, money } from "@/lib/format";

export const metadata: Metadata = { title: "Deal" };

function activityTitle(a: Activity) {
  switch (a.activity_type) {
    case "DEAL_CREATED": return "Lead received";
    case "NOTE_ADDED": return "Note";
    case "FOLLOW_UP_SCHEDULED": return "Next step scheduled";
    case "FOLLOW_UP_COMPLETED": return "Follow-up done";
    case "STAGE_CHANGED":
      return `Moved from ${a.previous_stage ? STAGE_LABELS[a.previous_stage] : "unknown"} to ${a.new_stage ? STAGE_LABELS[a.new_stage] : "unknown"}`;
  }
}

export default async function DealPage({ params }: PageProps<"/deals/[id]">) {
  const [viewer, { id }] = await Promise.all([requireViewer(), params]);
  const result = await getDeal(id);
  if (!result) notFound();
  const { deal, activities } = result;

  const today = businessDay(requestTime());
  const canEdit = viewer.role === "agent" && deal.ownerId === viewer.id;
  const active = isActive(deal.stage);
  const inStage = daysBetween(businessDay(new Date(deal.stageEnteredAt)), today);

  const facts: [string, string][] = [
    ["Potential deal value", money(deal.estimatedDealValue)],
    ["Asking price", money(deal.askingPrice)],
    ["Seller", deal.sellerName],
    ["Agent", deal.ownerName],
    ["Property", `${deal.propertyType}, ${deal.beds} bed, ${deal.baths} bath, ${deal.sqft.toLocaleString("en-US")} sq ft`],
    ["Reference", deal.propertyReference],
    ...(deal.expectedCloseOn
      ? [[deal.stage === "CLOSED" ? "Planned closing" : "Expected closing", formatDay(deal.expectedCloseOn)] as [string, string]]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/pipeline" className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">Back to pipeline</Link>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{deal.address}</h1>
        <p className="text-muted">{deal.city}, {deal.state} {deal.zip}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="font-bold">{STAGE_LABELS[deal.stage]}</span>
          <span className="text-sm text-muted">{inStage === 0 ? "since today" : `for ${days(inStage)}`}</span>
          <Flags deal={deal} />
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <section className="panel p-4 sm:p-5" aria-labelledby="next-step">
            <h2 id="next-step" className="text-lg font-bold">Next step</h2>
            {deal.nextAction && deal.nextActionDueAt ? (
              <p className="mt-1">
                <span className="block text-lg">{deal.nextAction}</span>
                <span className="text-sm text-muted">Due {formatDay(businessDay(new Date(deal.nextActionDueAt)))}</span>
              </p>
            ) : (
              <p className="mt-1 text-muted">{active ? "Nothing is scheduled for this deal." : "This deal has ended, so nothing is scheduled."}</p>
            )}
            {active && deal.attention.flags.includes("STALE") && isActive(deal.stage) && (
              <p className="mt-3 text-sm">
                No contact for {days(deal.attention.daysQuiet)}. In {STAGE_LABELS[deal.stage]} the limit is {days(STALE_AFTER_DAYS[deal.stage])}.
                {canEdit && " A note, a completed follow-up or a stage change clears this. Rescheduling does not."}
              </p>
            )}
            {canEdit && (
              <>
                <CompleteFollowUp dealId={deal.id} action={deal.nextAction} />
                {active && <ScheduleFollowUp dealId={deal.id} hasNextAction={Boolean(deal.nextAction)} today={today} tomorrow={addDays(today, 1)} latest={addDays(today, 365)} />}
              </>
            )}
          </section>

          {canEdit && (
            <>
              <section className="panel p-4 sm:p-5" aria-labelledby="move">
                <h2 id="move" className="text-lg font-bold">Move this deal</h2>
                <MoveStage dealId={deal.id} stage={deal.stage} today={today} latest={addDays(today, 365)} />
              </section>
              <section className="panel p-4 sm:p-5" aria-labelledby="note">
                <h2 id="note" className="text-lg font-bold">Add a note</h2>
                <NoteForm dealId={deal.id} />
              </section>
            </>
          )}

          <section aria-labelledby="history">
            <h2 id="history" className="mb-3 text-lg font-bold">What happened</h2>
            <ol className="space-y-4 border-l-2 border-line pl-4">
              {activities.map((a) => (
                <li key={a.id}>
                  <p className="font-semibold">{activityTitle(a)}</p>
                  {a.note && <p className="whitespace-pre-line break-words">{a.note}</p>}
                  <p className="text-sm text-muted">{formatInstant(a.created_at)}{a.actor && `, ${a.actor.full_name}`}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section className="panel p-4 sm:p-5" aria-labelledby="facts">
          <h2 id="facts" className="text-lg font-bold">Deal facts</h2>
          <dl className="mt-3 space-y-3">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          {!canEdit && <p className="mt-4 border-t border-line pt-4 text-sm text-muted">You can view this deal. Only {deal.ownerName} can change it.</p>}
        </section>
      </div>
    </div>
  );
}
