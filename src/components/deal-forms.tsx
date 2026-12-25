"use client";

import { useActionState, useId, useState } from "react";
import { addNote, completeFollowUp, moveStage, scheduleFollowUp, type FormState } from "@/app/actions";
import { STAGE_LABELS, transitionsFrom, type Stage } from "@/domain/stages";

const IDLE: FormState = { status: "idle" };

export function Message({ state }: { state: FormState }) {
  return (
    <p role="status" className={`text-sm font-semibold empty:hidden ${state.status === "ok" ? "text-ok" : "text-overdue"}`}>
      {state.message}
    </p>
  );
}

type FieldProps = { label: string; name: string; state: FormState; children: (props: {
  id: string; name: string; defaultValue: string; "aria-invalid": boolean; "aria-describedby": string | undefined; className: string;
}) => React.ReactNode };

export function Field({ label, name, state, children }: FieldProps) {
  const id = useId();
  const error = state.fields?.[name]?.[0];
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      {children({
        id, name, className: "field", defaultValue: state.values?.[name] ?? "",
        "aria-invalid": Boolean(error), "aria-describedby": error ? `${id}-error` : undefined,
      })}
      {error && <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-overdue">{error}</p>}
    </div>
  );
}

export function CompleteFollowUp({ dealId, action }: { dealId: string; action: string | null }) {
  const [state, run, pending] = useActionState(completeFollowUp, IDLE);
  // Once done there is no follow-up left; keep showing the confirmation.
  if (!action) return state.status === "ok" ? <div className="mt-3"><Message state={state} /></div> : null;
  return (
    <form action={run} className="mt-4 space-y-3">
      <input type="hidden" name="dealId" value={dealId} />
      <input type="hidden" name="expectedAction" value={action} />
      <Field label="Outcome (optional)" name="note" state={state}>
        {(p) => <input {...p} maxLength={700} placeholder="What came of it?" />}
      </Field>
      <button className="btn btn-primary" disabled={pending}>{pending ? "Saving" : "Mark done"}</button>
      {/* A success message here would describe the previous follow-up, not this one. */}
      {state.status === "error" && <Message state={state} />}
    </form>
  );
}

export function ScheduleFollowUp({ dealId, hasNextAction, today, tomorrow, latest }: {
  dealId: string; hasNextAction: boolean; today: string; tomorrow: string; latest: string;
}) {
  const [state, run, pending] = useActionState(scheduleFollowUp, IDLE);
  return (
    <div className="mt-4 space-y-2 border-t border-line pt-3">
    <details open={!hasNextAction || undefined}>
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">{hasNextAction ? "Replace the next step" : "Set the next step"}</summary>
      <form action={run} className="mt-2 space-y-3">
        <input type="hidden" name="dealId" value={dealId} />
        <div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
          <Field label="What will you do next?" name="action" state={state}>
            {(p) => <input {...p} required maxLength={200} placeholder="Call seller about the offer" />}
          </Field>
          <Field label="Due" name="dueOn" state={state}>
            {(p) => <input {...p} type="date" required min={today} max={latest} defaultValue={p.defaultValue || tomorrow} />}
          </Field>
        </div>
        <button className="btn btn-primary" disabled={pending}>{pending ? "Saving" : "Save next step"}</button>
      </form>
    </details>
    {/* Outside <details>, which closes after saving and would hide the confirmation. */}
    <Message state={state} />
    </div>
  );
}

export function NoteForm({ dealId }: { dealId: string }) {
  const [state, run, pending] = useActionState(addNote, IDLE);
  return (
    <form action={run} className="mt-3 space-y-3">
      <input type="hidden" name="dealId" value={dealId} />
      <Field label="Note" name="note" state={state}>
        {(p) => <textarea {...p} required rows={3} maxLength={1000} placeholder="Spoke to the seller..." />}
      </Field>
      <button className="btn btn-primary" disabled={pending}>{pending ? "Saving" : "Save note"}</button>
      <Message state={state} />
    </form>
  );
}

function moveLabel(from: Stage, to: Stage) {
  if (to === "LOST") return "Mark as lost";
  if (from === "NEGOTIATION" && to === "OFFER_SENT") return "Send revised offer";
  if (from === "UNDER_CONTRACT" && to === "NEGOTIATION") return "Reopen negotiation";
  return `Move to ${STAGE_LABELS[to]}`;
}

export function MoveStage({ dealId, stage, today, latest }: { dealId: string; stage: Stage; today: string; latest: string }) {
  const [target, setTarget] = useState<Stage | null>(null);
  const [state, run, pending] = useActionState(async (previous: FormState, form: FormData) => {
    const result = await moveStage(previous, form);
    if (result.status === "ok") setTarget(null);
    return result;
  }, IDLE);

  const options = transitionsFrom(stage);
  const chosen = options.find((o) => o.to === target);
  if (options.length === 0) {
    return <div className="mt-2 space-y-2"><Message state={state} /><p className="text-muted">{STAGE_LABELS[stage]} is final. A new attempt starts as a new deal.</p></div>;
  }
  return (
    <div className="mt-3 space-y-4">
      <div className="flex flex-wrap gap-2">
        {options.map(({ to }) => (
          <button key={to} type="button" aria-pressed={target === to} onClick={() => setTarget(target === to ? null : to)}
            className="btn aria-pressed:border-brand aria-pressed:ring-2 aria-pressed:ring-brand">
            {moveLabel(stage, to)}
          </button>
        ))}
      </div>
      {chosen && (
        <form key={chosen.to} action={run} className="space-y-3">
          <input type="hidden" name="dealId" value={dealId} />
          <input type="hidden" name="expectedStage" value={stage} />
          <input type="hidden" name="newStage" value={chosen.to} />
          {chosen.to === "UNDER_CONTRACT" && (
            <Field label="Expected closing date" name="expectedCloseOn" state={state}>
              {(p) => <input {...p} type="date" required min={today} max={latest} />}
            </Field>
          )}
          <Field label={chosen.requiresReason ? "Reason" : "Note (optional)"} name="note" state={state}>
            {(p) => <textarea {...p} rows={2} maxLength={1000} required={chosen.requiresReason} />}
          </Field>
          {(chosen.to === "LOST" || chosen.to === "CLOSED") && (
            <p className="text-sm">This is final and clears the next step. It cannot be undone.</p>
          )}
          <button className="btn btn-primary" disabled={pending}>{pending ? "Saving" : `Confirm: ${moveLabel(stage, chosen.to).toLowerCase()}`}</button>
        </form>
      )}
      <Message state={state} />
    </div>
  );
}
