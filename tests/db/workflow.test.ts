import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { classify } from "@/domain/attention";
import { STAGES, transitionsFrom, type Stage } from "@/domain/stages";
import { COMPLETE, createDatabase, MOVE, NOTE, SCHEDULE, today, type Database } from "./harness";

let t: Database;
beforeAll(async () => { t = await createDatabase(); });
beforeEach(async () => { await t.admin("select private.reset_demo_data()"); });

const day = async (offset: number) =>
  (await t.admin<{ d: string }>(`select (${today} + $1::int)::text as d`, [offset]))[0]!.d;
const deal = async (id: string) => (await t.admin<Record<string, unknown>>("select * from public.deals where id = $1", [id]))[0]!;
const lastEvent = async (id: string) =>
  (await t.admin("select activity_type, note, previous_stage, new_stage from public.deal_activities where deal_id = $1 order by id desc limit 1", [id]))[0];

describe("moving a deal", () => {
  it("the database allows exactly the transitions the app offers", async () => {
    const inDatabase = await t.admin<{ k: string }>(
      "select from_stage || '>' || to_stage || ':' || requires_reason as k from private.stage_transitions");
    const inApp = STAGES.flatMap((from) => transitionsFrom(from).map((x) => `${from}>${x.to}:${x.requiresReason}`));
    expect(inDatabase.map((r) => r.k).sort()).toEqual(inApp.sort());
  });

  it("saves the stage, the timestamps and the history together", async () => {
    const id = await t.dealId("P003");
    await t.as("daniel", MOVE, [id, "EVALUATION", "OFFER_SENT", "Offered", null]);
    const after = await deal(id);
    expect(after.stage).toBe("OFFER_SENT");
    expect(after.last_activity_at).toEqual(after.stage_entered_at);
    expect(Date.now() - (after.last_activity_at as Date).getTime()).toBeLessThan(60_000);
    expect(await lastEvent(id)).toEqual({
      activity_type: "STAGE_CHANGED", note: "Offered", previous_stage: "EVALUATION", new_stage: "OFFER_SENT" });
  });

  it("rejects every transition outside the allowlist", async () => {
    const examples: Record<Stage, string> = {
      LEAD: "P001", EVALUATION: "P003", OFFER_SENT: "P006", NEGOTIATION: "P011", UNDER_CONTRACT: "P009", CLOSED: "P018", LOST: "P014" };
    for (const from of STAGES) {
      const id = await t.dealId(examples[from]);
      const before = await t.snapshot(id);
      for (const to of STAGES.filter((s) => !transitionsFrom(from).some((x) => x.to === s))) {
        await expect(t.as("daniel", MOVE, [id, from, to, "x", await day(5)])).rejects.toThrow("INVALID_TRANSITION");
      }
      expect(await t.snapshot(id)).toEqual(before);
    }
  });

  it("rejects a move based on an outdated stage", async () => {
    const id = await t.dealId("P003");
    await t.as("daniel", MOVE, [id, "EVALUATION", "OFFER_SENT", null, null]);
    await expect(t.as("daniel", MOVE, [id, "EVALUATION", "OFFER_SENT", null, null])).rejects.toThrow("STAGE_CONFLICT");
  });

  it("requires a reason to lose a deal, then clears its follow-up", async () => {
    const id = await t.dealId("P003");
    await expect(t.as("daniel", MOVE, [id, "EVALUATION", "LOST", "  \n ", null])).rejects.toThrow("REASON_REQUIRED");
    await t.as("daniel", MOVE, [id, "EVALUATION", "LOST", "Seller kept it", null]);
    expect(await deal(id)).toMatchObject({ stage: "LOST", next_action: null, next_action_due_at: null });
  });

  it("requires a sensible closing date to go under contract", async () => {
    const id = await t.dealId("P011");
    for (const bad of [null, await day(-1), await day(366)]) {
      await expect(t.as("daniel", MOVE, [id, "NEGOTIATION", "UNDER_CONTRACT", null, bad])).rejects.toThrow("CLOSING_DATE_REQUIRED");
    }
    await t.as("daniel", MOVE, [id, "NEGOTIATION", "UNDER_CONTRACT", null, await day(14)]);
    expect((await deal(id)).stage).toBe("UNDER_CONTRACT");
    await t.as("daniel", MOVE, [id, "UNDER_CONTRACT", "NEGOTIATION", "Inspection", null]);
    expect((await deal(id)).expected_close_on).toBeNull();
  });

  it("rolls the stage back when writing history fails", async () => {
    const id = await t.dealId("P003");
    const before = await t.snapshot(id);
    await t.admin("alter table public.deal_activities add constraint boom check (note is distinct from 'boom')");
    await expect(t.as("daniel", MOVE, [id, "EVALUATION", "OFFER_SENT", "boom", null])).rejects.toThrow("boom");
    await t.admin("alter table public.deal_activities drop constraint boom");
    expect(await t.snapshot(id)).toEqual(before);
  });
});

describe("notes and follow-ups", () => {
  it("a note counts as activity", async () => {
    const id = await t.dealId("P004");
    await t.as("daniel", NOTE, [id, " <b>Spoke</b> to seller "]);
    expect(await lastEvent(id)).toMatchObject({ activity_type: "NOTE_ADDED", note: "<b>Spoke</b> to seller" });
    expect(Date.now() - ((await deal(id)).last_activity_at as Date).getTime()).toBeLessThan(60_000);
  });
  it("rejects blank and oversized notes", async () => {
    const id = await t.dealId("P004");
    await expect(t.as("daniel", NOTE, [id, "  "])).rejects.toThrow("NOTE_REQUIRED");
    await expect(t.as("daniel", NOTE, [id, "x".repeat(1001)])).rejects.toThrow("TEXT_TOO_LONG");
  });
  it("scheduling saves the Central date but does not hide a stale deal", async () => {
    const id = await t.dealId("P004");
    const before = (await deal(id)).last_activity_at;
    await t.as("daniel", SCHEDULE, [id, "Call Walt", await day(1)]);
    const after = await deal(id);
    expect(after.last_activity_at).toEqual(before);
    const attention = classify({
      stage: "EVALUATION", nextAction: after.next_action as string,
      nextActionDueAt: (after.next_action_due_at as Date).toISOString(),
      lastActivityAt: (after.last_activity_at as Date).toISOString(), expectedCloseOn: null }, new Date());
    expect(attention).toMatchObject({ flags: ["STALE"], daysOverdue: -1 });
  });
  it("replacing a follow-up keeps the old one in history", async () => {
    const id = await t.dealId("P003");
    await t.as("daniel", SCHEDULE, [id, "Call roofer", await day(4)]);
    expect((await lastEvent(id))?.note).toContain("Replaced: Review contractor's repair bid");
  });
  it("rejects past or missing dates, and deals that have ended", async () => {
    const id = await t.dealId("P003");
    for (const bad of [null, await day(-1), await day(366)]) {
      await expect(t.as("daniel", SCHEDULE, [id, "Call", bad])).rejects.toThrow("INVALID_DUE_DATE");
    }
    await expect(t.as("daniel", SCHEDULE, [await t.dealId("P018"), "Call", await day(1)])).rejects.toThrow("DEAL_ENDED");
  });
  it("completing records the outcome and leaves the deal asking for a next step", async () => {
    const id = await t.dealId("P002");
    const action = "Return seller's voicemail about the roof";
    await expect(t.as("daniel", COMPLETE, [id, "Something else", null])).rejects.toThrow("FOLLOW_UP_CONFLICT");
    await t.as("daniel", COMPLETE, [id, action, "Roof is 4 years old"]);
    expect(await deal(id)).toMatchObject({ next_action: null, next_action_due_at: null });
    expect((await lastEvent(id))?.note).toBe(`${action}. Outcome: Roof is 4 years old`);
    await expect(t.as("daniel", COMPLETE, [id, action, null])).rejects.toThrow("NO_FOLLOW_UP");
  });
  it("stops a runaway client after 30 changes in a minute", async () => {
    const id = await t.dealId("P015");
    await t.admin("delete from public.deal_activities where actor_id = (select owner_id from public.deals where id = $1)", [id]);
    for (let i = 0; i < 30; i++) await t.as("daniel", NOTE, [id, `note ${i}`]);
    await expect(t.as("daniel", NOTE, [id, "one too many"])).rejects.toThrow("TOO_MANY_CHANGES");
  });
});

describe("demo data", () => {
  it("covers every situation the product must show", async () => {
    const rows = await t.admin<Record<string, never>>("select * from public.deals");
    const flags = rows.map((d: Record<string, unknown>) => classify({
      stage: d.stage as Stage, nextAction: d.next_action as string | null,
      nextActionDueAt: (d.next_action_due_at as Date | null)?.toISOString() ?? null,
      lastActivityAt: (d.last_activity_at as Date).toISOString(),
      expectedCloseOn: (d.expected_close_on as Date | null)?.toISOString().slice(0, 10) ?? null }, new Date()));
    const active = rows.filter((d: Record<string, unknown>) => d.stage !== "CLOSED" && d.stage !== "LOST").length;
    const has = (f: string) => flags.filter((x) => x.flags.includes(f as never)).length;
    expect({
      total: rows.length, active, overdue: has("OVERDUE"), missing: has("NO_NEXT_ACTION"), stale: has("STALE"),
      dueToday: has("DUE_TODAY"), closingThisWeek: flags.filter((x) => x.daysToClose !== null && x.daysToClose <= 7).length,
      healthy: flags.filter((x) => x.flags.length === 0).length - (rows.length - active),
    }).toEqual({ total: 30, active: 24, overdue: 6, missing: 3, stale: 9, dueToday: 4, closingThisWeek: 3, healthy: 8 });
  });
  it("only contains transitions the workflow allows, and no future events", async () => {
    const bad = await t.admin(`select 1 from public.deal_activities a where created_at > now() or (activity_type = 'STAGE_CHANGED'
      and not exists (select 1 from private.stage_transitions s where s.from_stage = a.previous_stage and s.to_stage = a.new_stage))`);
    expect(bad).toEqual([]);
  });
  it("refreshes itself only until somebody makes a change", async () => {
    const refresh = async () => (await t.admin<{ ok: boolean }>("select private.refresh_demo_if_untouched() as ok"))[0]?.ok;
    expect(await refresh()).toBe(true);
    await t.as("daniel", NOTE, [await t.dealId("P001"), "Reviewer was here"]);
    expect(await refresh()).toBe(false);
    expect(await lastEvent(await t.dealId("P001"))).toMatchObject({ note: "Reviewer was here" });
  });
});
