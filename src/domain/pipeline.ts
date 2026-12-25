import type { Attention, Flag } from "./attention";
import { ACTIVE_STAGES, isActive, type ActiveStage, type Stage } from "./stages";

export type SummaryInput = { stage: Stage; estimatedDealValue: number; attention: Attention };

export type Summary = {
  count: number;
  value: number;
  overdue: number;
  noNextAction: number;
  stale: number;
  dueToday: number;
  /** Deals with at least one flag that means something has slipped (not merely due today). */
  slipping: number;
};

const SLIPPED: readonly Flag[] = ["OVERDUE", "NO_NEXT_ACTION", "STALE"];

export function isSlipping(attention: Attention): boolean {
  return attention.flags.some((flag) => SLIPPED.includes(flag));
}

/** Counts and value of ACTIVE deals. Closed and lost deals are never potential value. */
export function summarize(deals: readonly SummaryInput[]): Summary {
  const active = deals.filter((d) => isActive(d.stage));
  const withFlag = (flag: Flag) => active.filter((d) => d.attention.flags.includes(flag)).length;
  return {
    count: active.length,
    // Sum whole cents so thousands of additions cannot drift.
    value: active.reduce((cents, d) => cents + Math.round(d.estimatedDealValue * 100), 0) / 100,
    overdue: withFlag("OVERDUE"),
    noNextAction: withFlag("NO_NEXT_ACTION"),
    stale: withFlag("STALE"),
    dueToday: withFlag("DUE_TODAY"),
    slipping: active.filter((d) => isSlipping(d.attention)).length,
  };
}

export function summarizeByStage(deals: readonly SummaryInput[]): { stage: ActiveStage; summary: Summary }[] {
  return ACTIVE_STAGES.map((stage) => ({ stage, summary: summarize(deals.filter((d) => d.stage === stage)) }));
}
