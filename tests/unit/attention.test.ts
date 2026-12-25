import { describe, expect, it } from "vitest";
import { classify, compareAttention, STALE_AFTER_DAYS, type AttentionInput } from "@/domain/attention";
import { ACTIVE_STAGES } from "@/domain/stages";
import { addDays, businessDay, daysBetween } from "@/domain/time";

// Noon Central on a winter day.
const NOW = new Date("2026-12-28T18:00:00Z");
const at = (daysFromNow: number) => new Date(NOW.getTime() + daysFromNow * 86_400_000).toISOString();

function deal(overrides: Partial<AttentionInput> = {}): AttentionInput {
  return {
    stage: "LEAD",
    nextAction: "Call seller",
    nextActionDueAt: at(2),
    lastActivityAt: at(0),
    expectedCloseOn: null,
    ...overrides,
  };
}

describe("follow-up timing", () => {
  it("is healthy with a future follow-up and recent activity", () => {
    expect(classify(deal(), NOW)).toMatchObject({ flags: [], primary: null, daysOverdue: -2 });
  });
  it("flags a follow-up due today, even when its time of day has passed", () => {
    expect(classify(deal({ nextActionDueAt: "2026-12-28T06:30:00Z" }), NOW).flags).toEqual(["DUE_TODAY"]);
  });
  it("flags yesterday as overdue by one day", () => {
    expect(classify(deal({ nextActionDueAt: at(-1) }), NOW)).toMatchObject({ primary: "OVERDUE", daysOverdue: 1 });
  });
  it("flags a missing action, a missing date, or both", () => {
    for (const missing of [
      { nextAction: null, nextActionDueAt: null },
      { nextAction: null },
      { nextActionDueAt: null },
    ]) {
      expect(classify(deal(missing), NOW).flags).toEqual(["NO_NEXT_ACTION"]);
    }
  });
});

describe("staleness", () => {
  it.each(ACTIVE_STAGES)("%s: quiet for exactly the limit is fine, one more day is stale", (stage) => {
    const limit = STALE_AFTER_DAYS[stage];
    expect(classify(deal({ stage, lastActivityAt: at(-limit) }), NOW).flags).toEqual([]);
    expect(classify(deal({ stage, lastActivityAt: at(-limit - 1) }), NOW).flags).toEqual(["STALE"]);
  });
  it("uses the documented limits", () => {
    expect(STALE_AFTER_DAYS).toEqual({ LEAD: 3, EVALUATION: 5, OFFER_SENT: 2, NEGOTIATION: 2, UNDER_CONTRACT: 3 });
  });
  it.each(["CLOSED", "LOST"] as const)("%s deals never need attention", (stage) => {
    const ended = deal({ stage, nextActionDueAt: at(-30), lastActivityAt: at(-90) });
    expect(classify(ended, NOW)).toMatchObject({ flags: [], primary: null });
  });
  it("ignores clock skew that puts activity in the future", () => {
    expect(classify(deal({ lastActivityAt: at(1) }), NOW).daysQuiet).toBe(0);
  });
});

describe("combined conditions", () => {
  it("keeps every flag and lets the most urgent lead", () => {
    const overdueAndStale = classify(deal({ nextActionDueAt: at(-1), lastActivityAt: at(-10) }), NOW);
    expect(overdueAndStale).toMatchObject({ flags: ["OVERDUE", "STALE"], primary: "OVERDUE" });
    const missingAndStale = classify(deal({ nextAction: null, nextActionDueAt: null, lastActivityAt: at(-10) }), NOW);
    expect(missingAndStale.flags).toEqual(["NO_NEXT_ACTION", "STALE"]);
    const dueAndStale = classify(deal({ nextActionDueAt: at(0), lastActivityAt: at(-10) }), NOW);
    expect(dueAndStale.flags).toEqual(["STALE", "DUE_TODAY"]);
  });

  it("sorts overdue, missing, stale, due today, healthy; then by severity", () => {
    const make = (ref: string, value: number, overrides: Partial<AttentionInput>) => ({
      propertyReference: ref,
      estimatedDealValue: value,
      attention: classify(deal(overrides), NOW),
    });
    const list = [
      make("healthy", 900, {}),
      make("due-today", 1, { nextActionDueAt: at(0) }),
      make("stale", 1, { lastActivityAt: at(-9) }),
      make("missing", 1, { nextAction: null, nextActionDueAt: null }),
      make("overdue-1", 999, { nextActionDueAt: at(-1) }),
      make("overdue-5", 1, { nextActionDueAt: at(-5) }),
      make("overdue-1-small", 5, { nextActionDueAt: at(-1) }),
    ];
    expect(list.sort(compareAttention).map((d) => d.propertyReference)).toEqual([
      "overdue-5", "overdue-1", "overdue-1-small", "missing", "stale", "due-today", "healthy",
    ]);
  });
});

describe("calendar days in Central Time", () => {
  it("uses the Central date when UTC has already rolled over", () => {
    // 23:30 Central on Dec 28 is Dec 29 in UTC. A Dec 28 deadline is still due today.
    const lateEvening = new Date("2026-12-29T05:30:00Z");
    const dueDec28 = "2026-12-28T23:00:00Z";
    expect(businessDay(lateEvening)).toBe("2026-12-28");
    expect(classify(deal({ nextActionDueAt: dueDec28, lastActivityAt: dueDec28 }), lateEvening).flags).toEqual(["DUE_TODAY"]);
    // One hour later it is Dec 29 in Central as well.
    const afterMidnight = new Date("2026-12-29T06:30:00Z");
    expect(classify(deal({ nextActionDueAt: dueDec28, lastActivityAt: dueDec28 }), afterMidnight).flags).toEqual(["OVERDUE"]);
  });
  it("counts days, not 24-hour blocks, across daylight saving changes", () => {
    expect(daysBetween("2027-03-13", "2027-03-15")).toBe(2);
    expect(businessDay(new Date("2027-03-14T05:59:00Z"))).toBe("2027-03-13"); // still CST
    expect(businessDay(new Date("2027-07-01T04:59:00Z"))).toBe("2027-06-30"); // CDT
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("closing dates", () => {
  it("counts down only while under contract", () => {
    expect(classify(deal({ stage: "UNDER_CONTRACT", expectedCloseOn: "2026-12-29" }), NOW).daysToClose).toBe(1);
    expect(classify(deal({ stage: "UNDER_CONTRACT", expectedCloseOn: "2026-12-26" }), NOW).daysToClose).toBe(-2);
    expect(classify(deal({ stage: "CLOSED", expectedCloseOn: "2026-12-29" }), NOW).daysToClose).toBeNull();
  });
});
