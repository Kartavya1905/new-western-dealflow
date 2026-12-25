import { isActive, type ActiveStage, type Stage } from "./stages";
import { businessDay, daysBetween } from "./time";

export type Flag = "OVERDUE" | "NO_NEXT_ACTION" | "STALE" | "DUE_TODAY";

/** Highest priority first. A product rule, not a prediction. */
export const FLAG_PRIORITY: readonly Flag[] = ["OVERDUE", "NO_NEXT_ACTION", "STALE", "DUE_TODAY"];

/** A deal is stale when it has been quiet for MORE than this many calendar days. */
export const STALE_AFTER_DAYS: Record<ActiveStage, number> = {
  LEAD: 3,
  EVALUATION: 5,
  OFFER_SENT: 2,
  NEGOTIATION: 2,
  UNDER_CONTRACT: 3,
};

/** Closings this close are highlighted. Information, not a warning. */
export const CLOSING_SOON_DAYS = 7;

export type AttentionInput = {
  stage: Stage;
  nextAction: string | null;
  nextActionDueAt: string | null;
  lastActivityAt: string;
  expectedCloseOn: string | null;
};

export type Attention = {
  /** Every condition that applies, highest priority first. */
  flags: Flag[];
  primary: Flag | null;
  /** Days past the due date; negative when it is still ahead; null without a follow-up. */
  daysOverdue: number | null;
  daysQuiet: number;
  /** Days until closing for a deal under contract; negative when the date has passed. */
  daysToClose: number | null;
};

export function classify(deal: AttentionInput, now: Date): Attention {
  const today = businessDay(now);
  const daysQuiet = Math.max(0, daysBetween(businessDay(new Date(deal.lastActivityAt)), today));

  if (!isActive(deal.stage)) {
    return { flags: [], primary: null, daysOverdue: null, daysQuiet, daysToClose: null };
  }

  const hasNextAction = Boolean(deal.nextAction && deal.nextActionDueAt);
  const daysOverdue =
    hasNextAction && deal.nextActionDueAt
      ? daysBetween(businessDay(new Date(deal.nextActionDueAt)), today)
      : null;

  const applies: Record<Flag, boolean> = {
    OVERDUE: daysOverdue !== null && daysOverdue > 0,
    NO_NEXT_ACTION: !hasNextAction,
    STALE: daysQuiet > STALE_AFTER_DAYS[deal.stage],
    DUE_TODAY: daysOverdue === 0,
  };
  const flags = FLAG_PRIORITY.filter((flag) => applies[flag]);

  return {
    flags,
    primary: flags[0] ?? null,
    daysOverdue,
    daysQuiet,
    daysToClose:
      deal.stage === "UNDER_CONTRACT" && deal.expectedCloseOn ? daysBetween(today, deal.expectedCloseOn) : null,
  };
}

type Ranked = { attention: Attention; estimatedDealValue: number; propertyReference: string };

/**
 * Sort order for work lists: primary flag, then most days overdue, then longest
 * quiet, then larger deal. The reference makes ties stable.
 */
export function compareAttention(a: Ranked, b: Ranked): number {
  const rank = (x: Ranked) => (x.attention.primary ? FLAG_PRIORITY.indexOf(x.attention.primary) : FLAG_PRIORITY.length);
  const overdue = (x: Ranked) => Math.max(0, x.attention.daysOverdue ?? 0);
  return (
    rank(a) - rank(b) ||
    overdue(b) - overdue(a) ||
    b.attention.daysQuiet - a.attention.daysQuiet ||
    b.estimatedDealValue - a.estimatedDealValue ||
    a.propertyReference.localeCompare(b.propertyReference)
  );
}
