import { describe, expect, it } from "vitest";
import { ACTIVE_STAGES, findTransition, isActive, STAGES, transitionsFrom, type Stage } from "@/domain/stages";

// Written out by hand, not derived from the implementation.
const ALLOWED: Record<Stage, Stage[]> = {
  LEAD: ["EVALUATION", "LOST"],
  EVALUATION: ["OFFER_SENT", "LOST"],
  OFFER_SENT: ["NEGOTIATION", "UNDER_CONTRACT", "LOST"],
  NEGOTIATION: ["OFFER_SENT", "UNDER_CONTRACT", "LOST"],
  UNDER_CONTRACT: ["NEGOTIATION", "CLOSED", "LOST"],
  CLOSED: [],
  LOST: [],
};

describe("stage transitions", () => {
  const pairs = STAGES.flatMap((from) => STAGES.map((to) => [from, to, ALLOWED[from].includes(to)] as const));
  it.each(pairs)("%s -> %s allowed: %s", (from, to, allowed) => {
    expect(Boolean(findTransition(from, to))).toBe(allowed);
  });

  it("treats only closed and lost as final", () => {
    expect(STAGES.filter((s) => transitionsFrom(s).length === 0)).toEqual(["CLOSED", "LOST"]);
    expect(STAGES.filter(isActive)).toEqual([...ACTIVE_STAGES]);
  });

  it("requires a reason for losing a deal or reopening a contract, and for nothing else", () => {
    const needReason = STAGES.flatMap((from) =>
      transitionsFrom(from).filter((t) => t.requiresReason).map((t) => `${from}>${t.to}`),
    );
    expect(needReason.sort()).toEqual(
      ["EVALUATION>LOST", "LEAD>LOST", "NEGOTIATION>LOST", "OFFER_SENT>LOST", "UNDER_CONTRACT>LOST", "UNDER_CONTRACT>NEGOTIATION"].sort(),
    );
  });
});
