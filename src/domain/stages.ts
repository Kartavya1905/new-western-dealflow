export const STAGES = ["LEAD", "EVALUATION", "OFFER_SENT", "NEGOTIATION", "UNDER_CONTRACT", "CLOSED", "LOST"] as const;
export type Stage = (typeof STAGES)[number];

export const ACTIVE_STAGES = ["LEAD", "EVALUATION", "OFFER_SENT", "NEGOTIATION", "UNDER_CONTRACT"] as const;
export type ActiveStage = (typeof ACTIVE_STAGES)[number];

export const STAGE_LABELS: Record<Stage, string> = {
  LEAD: "Lead",
  EVALUATION: "Evaluation",
  OFFER_SENT: "Offer sent",
  NEGOTIATION: "Negotiation",
  UNDER_CONTRACT: "Under contract",
  CLOSED: "Closed",
  LOST: "Lost",
};

type Transition = { to: Stage; requiresReason: boolean };

/**
 * The transition allowlist, in the order the UI offers it. The database enforces
 * its own copy (private.stage_transitions); tests/db/workflow.test.ts fails if they drift.
 *
 * - Forward moves follow the paperwork, so a deal cannot skip evaluation or an offer.
 * - NEGOTIATION -> OFFER_SENT is a revised offer.
 * - UNDER_CONTRACT -> NEGOTIATION is a price reopened, usually after inspection.
 * - Any active deal can be lost. Closed and lost are final.
 * - Moves that need explaining later require a reason now.
 */
const TRANSITIONS: Record<Stage, readonly Transition[]> = {
  LEAD: [
    { to: "EVALUATION", requiresReason: false },
    { to: "LOST", requiresReason: true },
  ],
  EVALUATION: [
    { to: "OFFER_SENT", requiresReason: false },
    { to: "LOST", requiresReason: true },
  ],
  OFFER_SENT: [
    { to: "UNDER_CONTRACT", requiresReason: false },
    { to: "NEGOTIATION", requiresReason: false },
    { to: "LOST", requiresReason: true },
  ],
  NEGOTIATION: [
    { to: "UNDER_CONTRACT", requiresReason: false },
    { to: "OFFER_SENT", requiresReason: false },
    { to: "LOST", requiresReason: true },
  ],
  UNDER_CONTRACT: [
    { to: "CLOSED", requiresReason: false },
    { to: "NEGOTIATION", requiresReason: true },
    { to: "LOST", requiresReason: true },
  ],
  CLOSED: [],
  LOST: [],
};

export function transitionsFrom(stage: Stage): readonly Transition[] {
  return TRANSITIONS[stage];
}

export function findTransition(from: Stage, to: Stage): Transition | undefined {
  return TRANSITIONS[from].find((t) => t.to === to);
}

export function isActive(stage: Stage): stage is ActiveStage {
  return stage !== "CLOSED" && stage !== "LOST";
}
