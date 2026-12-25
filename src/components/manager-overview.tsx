import Link from "next/link";
import { compareAttention } from "@/domain/attention";
import { isSlipping, summarize, summarizeByStage } from "@/domain/pipeline";
import { STAGE_LABELS } from "@/domain/stages";
import { businessDay, daysBetween } from "@/domain/time";
import type { Deal } from "@/lib/data";
import { days, formatDay, money } from "@/lib/format";
import { DealRow, Stat, Stats } from "./deal-bits";

const th = "px-1 py-2 text-right text-xs font-semibold text-muted first:pl-3 first:text-left last:pr-3 sm:px-3 sm:first:pl-4 sm:last:pr-4";
const td = "px-1 py-2.5 text-right first:pl-3 first:text-left last:pr-3 sm:px-3 sm:first:pl-4 sm:last:pr-4";

/** A count that links to the deals behind it, so a number always leads to names. */
function Count({ n, href, label }: { n: number; href: string; label: string }) {
  if (n === 0) return <span className="text-muted">0</span>;
  return <Link href={href} aria-label={`${n} ${label}`} className="inline-block min-w-6 py-1 font-bold underline underline-offset-4">{n}</Link>;
}

export function ManagerOverview({ deals, now }: { deals: Deal[]; now: Date }) {
  const total = summarize(deals);
  const today = businessDay(now);
  const slipping = deals.filter((d) => isSlipping(d.attention)).sort(compareAttention);
  const slippingValue = summarize(slipping).value;

  const stages = summarizeByStage(deals).map(({ stage, summary }) => {
    const inStage = deals.filter((d) => d.stage === stage);
    const age = inStage.reduce((sum, d) => sum + daysBetween(businessDay(new Date(d.stageEnteredAt)), today), 0);
    return { stage, summary, averageAge: inStage.length ? Math.round(age / inStage.length) : null };
  });
  const maxValue = Math.max(1, ...stages.map((s) => s.summary.value));

  const agents = [...new Map(deals.map((d) => [d.ownerId, d.ownerName]))]
    .map(([id, name]) => ({ id, name, summary: summarize(deals.filter((d) => d.ownerId === id)) }))
    .sort((a, b) => b.summary.slipping - a.summary.slipping || a.name.localeCompare(b.name));

  const ended = (stage: "CLOSED" | "LOST") => deals.filter((d) => d.stage === stage).length;

  if (deals.length === 0) return <p className="panel p-6">There are no deals in the pipeline yet.</p>;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm font-semibold text-muted">{formatDay(today)}</p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {slipping.length === 0
            ? `All ${total.count} active deals are on track`
            : `${slipping.length} of ${total.count} active deals are slipping, worth ${money(slippingValue)}`}
        </h1>
        <p className="mt-1 text-sm text-muted">Slipping means an overdue follow-up, no next step, or no contact for longer than the stage allows.</p>
      </div>

      <Stats columns="grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        <Stat wide label="Potential deal value" value={money(total.value)} hint="Synthetic, active deals only" />
        <Stat label="Active deals" value={total.count} href="/pipeline" hint={`${ended("CLOSED")} closed, ${ended("LOST")} lost`} />
        <Stat label="Overdue follow-ups" value={total.overdue} href="/pipeline?show=OVERDUE" />
        <Stat label="Gone quiet" value={total.stale} href="/pipeline?show=STALE" />
        <Stat label="No next step" value={total.noNextAction} href="/pipeline?show=NO_NEXT_ACTION" />
      </Stats>

      <section aria-labelledby="by-stage">
        <h2 id="by-stage" className="mb-2 text-lg font-bold">Pipeline by stage</h2>
        <div className="panel">
          <table className="w-full text-[0.8125rem] sm:text-sm">
            <thead>
              <tr>
                <th scope="col" className={th}>Stage</th>
                <th scope="col" className={th}>Deals</th>
                <th scope="col" className={th}>Slipping</th>
                <th scope="col" className={`${th} hidden sm:table-cell`}>Average time in stage</th>
                <th scope="col" className={th}>Potential value</th>
              </tr>
            </thead>
            <tbody>
              {stages.map(({ stage, summary, averageAge }) => (
                <tr key={stage} className="border-t border-line">
                  <th scope="row" className={`${td} font-semibold`}>{STAGE_LABELS[stage]}</th>
                  <td className={td}>{summary.count}</td>
                  <td className={td}><Count n={summary.slipping} href={`/pipeline?show=SLIPPING&stage=${stage}`} label={`slipping in ${STAGE_LABELS[stage]}`} /></td>
                  <td className={`${td} hidden sm:table-cell`}>{averageAge === null ? "None" : days(averageAge)}</td>
                  <td className={`${td} sm:w-2/5`}>
                    <span className="flex items-center justify-end gap-3">
                      <span aria-hidden className="hidden h-3 flex-1 sm:block" title={`${STAGE_LABELS[stage]}: ${money(summary.value)}`}>
                        <span className="block h-full rounded-r bg-brand-bar" style={{ width: `${(summary.value / maxValue) * 100}%` }} />
                      </span>
                      <span className="shrink-0 sm:w-24">{money(summary.value)}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="by-agent">
        <h2 id="by-agent" className="mb-2 text-lg font-bold">By agent</h2>
        <div className="panel">
          <table className="w-full text-[0.8125rem] sm:text-sm">
            <thead>
              <tr>
                <th scope="col" className={th}>Agent</th>
                <th scope="col" className={th}>Active</th>
                <th scope="col" className={th}>Overdue</th>
                <th scope="col" className={th}>Quiet</th>
                <th scope="col" className={`${th} hidden sm:table-cell`}>No next step</th>
                <th scope="col" className={`${th} hidden sm:table-cell`}>Potential value</th>
              </tr>
            </thead>
            <tbody>
              {agents.map(({ id, name, summary }) => (
                <tr key={id} className="border-t border-line">
                  <th scope="row" className={`${td} font-semibold`}>
                    <Link href={`/pipeline?agent=${id}`} className="inline-block py-1 underline underline-offset-4">{name}</Link>
                  </th>
                  <td className={td}>{summary.count}</td>
                  <td className={td}><Count n={summary.overdue} href={`/pipeline?show=OVERDUE&agent=${id}`} label={`overdue for ${name}`} /></td>
                  <td className={td}><Count n={summary.stale} href={`/pipeline?show=STALE&agent=${id}`} label={`gone quiet for ${name}`} /></td>
                  <td className={`${td} hidden sm:table-cell`}><Count n={summary.noNextAction} href={`/pipeline?show=NO_NEXT_ACTION&agent=${id}`} label={`without a next step for ${name}`} /></td>
                  <td className={`${td} hidden sm:table-cell`}>{money(summary.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {slipping.length > 0 && (
        <section aria-labelledby="stuck">
          <h2 id="stuck" className="text-lg font-bold">Where deals are stuck ({slipping.length})</h2>
          <p className="mb-2 text-sm text-muted">Most urgent first. Open a deal to read its history.</p>
          <ul className="panel overflow-hidden">{slipping.map((d) => <DealRow key={d.id} deal={d} showOwner />)}</ul>
        </section>
      )}

      {ended("LOST") > 0 && total.count > 0 && (
        <p className="text-sm">
          <Link className="font-semibold underline underline-offset-4" href="/pipeline#ended">See closed and lost deals, with reasons</Link>
        </p>
      )}
    </div>
  );
}
