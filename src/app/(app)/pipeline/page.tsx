import type { Metadata } from "next";
import Link from "next/link";
import { compareAttention, FLAG_PRIORITY, type Flag } from "@/domain/attention";
import { isSlipping, summarize } from "@/domain/pipeline";
import { ACTIVE_STAGES, isActive, STAGE_LABELS } from "@/domain/stages";
import { Flags, nextStepText } from "@/components/deal-bits";
import { listDeals, requireViewer, type Deal } from "@/lib/data";
import { FLAG_LABELS, money } from "@/lib/format";

export const metadata: Metadata = { title: "Pipeline" };

const single = (v: string | string[] | undefined) => (typeof v === "string" ? v.slice(0, 100) : "");

function matchesShow(deal: Deal, show: string) {
  if (show === "SLIPPING") return isSlipping(deal.attention);
  if (FLAG_PRIORITY.includes(show as Flag)) return deal.attention.flags.includes(show as Flag);
  return true;
}

export default async function PipelinePage({ searchParams }: PageProps<"/pipeline">) {
  const [viewer, deals, params] = await Promise.all([requireViewer(), listDeals(), searchParams]);
  const show = single(params.show);
  const q = single(params.q).trim();
  const agent = viewer.role === "manager" ? single(params.agent) : "";
  const stageFilter = ACTIVE_STAGES.find((s) => s === single(params.stage));

  const needle = q.toLowerCase();
  const visible = deals.filter(
    (d) =>
      matchesShow(d, show) &&
      (!agent || d.ownerId === agent) &&
      (!needle || [d.address, d.city, d.sellerName, d.propertyReference].some((t) => t.toLowerCase().includes(needle))),
  );
  const filtered = Boolean(show || q || agent || stageFilter);
  const active = visible.filter((d) => isActive(d.stage) && (!stageFilter || d.stage === stageFilter)).sort(compareAttention);
  const ended = stageFilter ? [] : visible.filter((d) => !isActive(d.stage));
  const agents = [...new Map(deals.map((d) => [d.ownerId, d.ownerName]))];
  const stages = stageFilter ? [stageFilter] : ACTIVE_STAGES;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{viewer.role === "manager" ? "Team pipeline" : "My pipeline"}</h1>

      <form className="flex flex-wrap items-end gap-3" action="/pipeline">
        <label className="w-full sm:w-64">
          <span className="label">Search</span>
          <input className="field" type="search" name="q" defaultValue={q} maxLength={100} placeholder="Address, city or seller" />
        </label>
        <label className="min-w-0 flex-1 sm:flex-none">
          <span className="label">Show</span>
          <select className="field" name="show" defaultValue={show}>
            <option value="">All deals</option>
            <option value="SLIPPING">Anything slipping</option>
            {FLAG_PRIORITY.map((f) => <option key={f} value={f}>{FLAG_LABELS[f]}</option>)}
          </select>
        </label>
        {viewer.role === "manager" && (
          <label className="min-w-0 flex-1 sm:flex-none">
            <span className="label">Agent</span>
            <select className="field" name="agent" defaultValue={agent}>
              <option value="">Everyone</option>
              {agents.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        )}
        {stageFilter && <input type="hidden" name="stage" value={stageFilter} />}
        <button className="btn btn-primary">Apply</button>
        {filtered && <Link href="/pipeline" className="btn">Clear</Link>}
      </form>

      {filtered && (
        <p role="status" className="text-sm font-semibold">
          {active.length} active {active.length === 1 ? "deal" : "deals"}{stageFilter && ` in ${STAGE_LABELS[stageFilter]}`} match, worth {money(summarize(active).value)}
        </p>
      )}

      <div className={`grid items-start gap-4 ${stageFilter ? "" : "md:grid-cols-3 lg:grid-cols-5"}`}>
        {stages.map((stage) => {
          const inStage = active.filter((d) => d.stage === stage);
          const summary = summarize(inStage);
          return (
            <section key={stage} aria-labelledby={`stage-${stage}`} className="min-w-0">
              <h2 id={`stage-${stage}`} className="font-bold">{STAGE_LABELS[stage]} ({summary.count})</h2>
              <p className="mb-2 text-sm text-muted">{money(summary.value)}</p>
              {inStage.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line p-3 text-sm text-muted">No deals</p>
              ) : (
                <ul className="space-y-2">
                  {inStage.map((d) => (
                    <li key={d.id}>
                      <Link href={`/deals/${d.id}`} className="panel block space-y-1.5 p-3 text-sm hover:border-ink">
                        <Flags deal={d} />
                        <span className="block font-semibold">{d.address}</span>
                        <span className="block text-muted">{d.city} · {money(d.estimatedDealValue)}</span>
                        <span className="block">{nextStepText(d)}</span>
                        {viewer.role === "manager" && <span className="block text-muted">{d.ownerName}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {ended.length > 0 && (
        <section id="ended" aria-labelledby="ended-title">
          <h2 id="ended-title" className="mb-2 text-lg font-bold">Closed and lost ({ended.length})</h2>
          <ul className="panel overflow-hidden">
            {ended.map((d) => (
              <li key={d.id} className="border-t border-line first:border-t-0">
                <Link href={`/deals/${d.id}`} className="flex flex-wrap justify-between gap-x-6 px-4 py-3 text-sm hover:bg-page">
                  <span>
                    <span className="font-semibold">{d.address}</span>, {d.city}
                    {viewer.role === "manager" && <span className="text-muted"> · {d.ownerName}</span>}
                  </span>
                  <span className="text-muted"><span className="font-semibold text-ink">{STAGE_LABELS[d.stage]}</span> · {money(d.estimatedDealValue)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
