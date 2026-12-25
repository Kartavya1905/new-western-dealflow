import Link from "next/link";
import type { Flag } from "@/domain/attention";
import { CLOSING_SOON_DAYS } from "@/domain/attention";
import { isActive, STAGE_LABELS } from "@/domain/stages";
import { businessDay } from "@/domain/time";
import type { Deal } from "@/lib/data";
import { closingText, flagDetail, formatDay, money } from "@/lib/format";

const FLAG_STYLE: Record<Flag, string> = {
  OVERDUE: "bg-overdue-bg text-overdue",
  NO_NEXT_ACTION: "bg-missing-bg text-missing",
  STALE: "bg-stale-bg text-stale",
  DUE_TODAY: "bg-due-bg text-due",
};
const badge = "inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-bold";

export function Flags({ deal }: { deal: Deal }) {
  const { flags, daysToClose } = deal.attention;
  return (
    <span className="flex flex-wrap gap-1.5">
      {flags.map((flag) => <span key={flag} className={`${badge} ${FLAG_STYLE[flag]}`}>{flagDetail(flag, deal)}</span>)}
      {flags.length === 0 && isActive(deal.stage) && <span className={`${badge} bg-ok-bg text-ok`}>On track</span>}
      {daysToClose !== null && daysToClose <= CLOSING_SOON_DAYS && (
        <span className={`${badge} border border-brand text-brand`}>{closingText(daysToClose)}</span>
      )}
    </span>
  );
}

export function nextStepText(deal: Deal): string {
  if (!deal.nextAction || !deal.nextActionDueAt) return isActive(deal.stage) ? "Decide the next step and give it a date" : "";
  return `${deal.nextAction} (${formatDay(businessDay(new Date(deal.nextActionDueAt)))})`;
}

/** One line of a work list: what to do comes first, the property second. */
export function DealRow({ deal, showOwner = false }: { deal: Deal; showOwner?: boolean }) {
  return (
    <li className="border-t border-line first:border-t-0">
      <Link href={`/deals/${deal.id}`} className="grid gap-x-6 gap-y-1.5 px-4 py-3 hover:bg-page sm:grid-cols-[1fr_auto]">
        <span className="min-w-0">
          <span className="block font-semibold">{nextStepText(deal)}</span>
          <span className="block text-sm text-muted">
            {deal.address}, {deal.city} · {deal.sellerName}
            {showOwner && <> · <span className="font-semibold text-ink">{deal.ownerName}</span></>}
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:flex-col sm:items-end">
          <Flags deal={deal} />
          <span className="text-sm text-muted">{STAGE_LABELS[deal.stage]} · {money(deal.estimatedDealValue)}</span>
        </span>
      </Link>
    </li>
  );
}

export function Stat({ label, value, href, hint, wide }: { label: string; value: string | number; href?: string; hint?: string; wide?: boolean }) {
  const body = (
    <>
      <span className="block text-2xl font-bold sm:text-3xl">{value}</span>
      <span className="block text-sm font-semibold">{label}</span>
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </>
  );
  const box = "block bg-surface p-4";
  return <li className={wide ? "col-span-2 lg:col-span-1" : undefined}>{href ? <Link href={href} className={`${box} h-full hover:bg-page`}>{body}</Link> : <div className={`${box} h-full`}>{body}</div>}</li>;
}

export function Stats({ children, columns }: { children: React.ReactNode; columns: string }) {
  return <ul className={`grid gap-px overflow-hidden rounded-lg border border-line bg-line ${columns}`}>{children}</ul>;
}
