import { describe, expect, it } from "vitest";
import type { Attention, Flag } from "@/domain/attention";
import { summarize, summarizeByStage } from "@/domain/pipeline";
import type { Stage } from "@/domain/stages";
import { addNoteSchema, completeFollowUpSchema, moveStageSchema, scheduleFollowUpSchema } from "@/domain/validation";

const attention = (...flags: Flag[]): Attention => ({
  flags, primary: flags[0] ?? null, daysOverdue: null, daysQuiet: 0, daysToClose: null,
});
const row = (stage: Stage, estimatedDealValue: number, ...flags: Flag[]) => ({
  stage, estimatedDealValue, attention: attention(...flags),
});

describe("pipeline totals", () => {
  const deals = [
    row("LEAD", 100_000.1, "NO_NEXT_ACTION", "STALE"),
    row("LEAD", 200_000.2, "DUE_TODAY"),
    row("NEGOTIATION", 50_000, "OVERDUE", "STALE"),
    row("CLOSED", 999_999),
    row("LOST", 888_888),
  ];
  it("excludes closed and lost deals, and counts a deal with two problems once", () => {
    expect(summarize(deals)).toEqual({
      count: 3, value: 350_000.3, overdue: 1, noNextAction: 1, stale: 2, dueToday: 1, slipping: 2,
    });
  });
  it("lists every active stage, including empty ones, and adds up to the total", () => {
    const stages = summarizeByStage(deals);
    expect(stages.map((s) => [s.stage, s.summary.count])).toEqual([
      ["LEAD", 2], ["EVALUATION", 0], ["OFFER_SENT", 0], ["NEGOTIATION", 1], ["UNDER_CONTRACT", 0],
    ]);
    expect(stages[0]?.summary.value).toBe(300_000.3); // 0.1 + 0.2 without float drift
  });
  it("handles an empty pipeline", () => {
    expect(summarize([])).toMatchObject({ count: 0, value: 0, slipping: 0 });
  });
});

describe("input validation", () => {
  const dealId = "7f3b8c1e-8a53-4f0e-9d0c-2a6f3f9b1c11";
  it("drops client-supplied ownership and role", () => {
    const parsed = addNoteSchema.parse({ dealId, note: " hi ", owner_id: dealId, role: "manager" });
    expect(parsed).toEqual({ dealId, note: "hi" });
  });
  it("rejects blank and oversized text", () => {
    expect(addNoteSchema.safeParse({ dealId, note: "   " }).success).toBe(false);
    expect(addNoteSchema.safeParse({ dealId, note: "x".repeat(1001) }).success).toBe(false);
    expect(scheduleFollowUpSchema.safeParse({ dealId, action: "x".repeat(201), dueOn: "2026-12-30" }).success).toBe(false);
  });
  it("rejects impossible dates, unknown stages and malformed ids", () => {
    expect(scheduleFollowUpSchema.safeParse({ dealId, action: "Call", dueOn: "2026-02-30" }).success).toBe(false);
    expect(moveStageSchema.safeParse({ dealId, expectedStage: "LEAD", newStage: "WON" }).success).toBe(false);
    expect(addNoteSchema.safeParse({ dealId: "1 or 1=1", note: "x" }).success).toBe(false);
  });
  it("accepts every id the database can hold, including seeded ones without version bits", () => {
    const seeded = "e8f67c26-71b2-4077-ec10-78d786534d6a"; // real id of P001; z.uuid() rejects it
    expect(addNoteSchema.safeParse({ dealId: seeded, note: "x" }).success).toBe(true);
  });
  it("turns blank optional fields into null", () => {
    expect(moveStageSchema.parse({ dealId, expectedStage: "LEAD", newStage: "EVALUATION", note: " ", expectedCloseOn: "" }))
      .toMatchObject({ note: null, expectedCloseOn: null });
    expect(completeFollowUpSchema.parse({ dealId, expectedAction: "Call" }).note).toBeNull();
  });
});
