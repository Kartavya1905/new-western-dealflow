import type { Flag } from "@/domain/attention";
import { CLOSING_SOON_DAYS, compareAttention, FLAG_PRIORITY } from "@/domain/attention";
import { summarize } from "@/domain/pipeline";
import { isActive } from "@/domain/stages";
import { businessDay } from "@/domain/time";
import type { Deal, Viewer } from "@/lib/data";
import { formatDay } from "@/lib/format";
import { DealRow, Stat, Stats } from "./deal-bits";

const SECTIONS: Record<Flag, { title: string; help: string }> = {
  OVERDUE: { title: "Overdue follow-ups", help: "You promised these and the date has passed." },
  NO_NEXT_ACTION: { title: "No next step", help: "Nothing is scheduled, so nothing will remind you." },
  STALE: { title: "Gone quiet", help: "No contact for longer than this stage allows." },
  DUE_TODAY: { title: "Due today", help: "Planned for today." },
};

export function AgentToday({ viewer, deals, now }: { viewer: Viewer; deals: Deal[]; now: Date }) {
  const active = deals.filter((d) => isActive(d.stage)).sort(compareAttention);
  const summary = summarize(deals);
  const needsAction = active.filter((d) => d.attention.primary);
  const onTrack = active.filter((d) => !d.attention.primary);
  const closing = active
    .filter((d) => d.attention.daysToClose !== null && d.attention.daysToClose <= CLOSING_SOON_DAYS)
    .sort((a, b) => (a.attention.daysToClose ?? 0) - (b.attention.daysToClose ?? 0));

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm font-semibold text-muted">{formatDay(businessDay(now))}</p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {needsAction.length === 0
            ? "Nothing needs you right now"
            : `${viewer.fullName.split(" ")[0]}, ${needsAction.length} of your ${active.length} active deals need${needsAction.length === 1 ? "s" : ""} you today`}
        </h1>
      </div>

      <Stats columns="grid-cols-2 lg:grid-cols-4">
        <Stat label="Overdue follow-ups" value={summary.overdue} href="/pipeline?show=OVERDUE" />
        <Stat label="Gone quiet" value={summary.stale} href="/pipeline?show=STALE" />
        <Stat label="Due today" value={summary.dueToday} href="/pipeline?show=DUE_TODAY" />
        <Stat label="Active deals" value={summary.count} href="/pipeline" />
      </Stats>

      {active.length === 0 && <p className="panel p-6">You have no active deals. New deals appear here once they are assigned to you.</p>}

      {FLAG_PRIORITY.map((flag) => {
        const list = needsAction.filter((d) => d.attention.primary === flag);
        if (list.length === 0) return null;
        return (
          <section key={flag} aria-labelledby={`section-${flag}`}>
            <h2 id={`section-${flag}`} className="text-lg font-bold">{SECTIONS[flag].title} ({list.length})</h2>
            <p className="mb-2 text-sm text-muted">{SECTIONS[flag].help}</p>
            <ul className="panel overflow-hidden">{list.map((d) => <DealRow key={d.id} deal={d} />)}</ul>
          </section>
        );
      })}

      {closing.length > 0 && (
        <section aria-labelledby="section-closing">
          <h2 id="section-closing" className="mb-2 text-lg font-bold">Closing within {CLOSING_SOON_DAYS} days ({closing.length})</h2>
          <ul className="panel overflow-hidden">{closing.map((d) => <DealRow key={d.id} deal={d} />)}</ul>
        </section>
      )}

      {onTrack.length > 0 && (
        <details className="panel overflow-hidden">
          <summary className="min-h-11 cursor-pointer px-4 py-3 font-bold">On track ({onTrack.length})</summary>
          <ul className="border-t border-line">{onTrack.map((d) => <DealRow key={d.id} deal={d} />)}</ul>
        </details>
      )}
    </div>
  );
}
