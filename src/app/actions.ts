"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  addNoteSchema, completeFollowUpSchema, moveStageSchema, scheduleFollowUpSchema, signInSchema,
} from "@/domain/validation";
import { STAGE_LABELS } from "@/domain/stages";
import { findViewer } from "@/lib/data";
import { formatDay } from "@/lib/format";
import { createClient } from "@/lib/supabase";

export type FormState = {
  status: "idle" | "ok" | "error";
  message?: string;
  fields?: Record<string, string[] | undefined>;
  /** What the user typed, returned on failure so nothing is lost. */
  values?: Record<string, string>;
};

/** Codes raised by the database functions, in words a person can act on. */
const MESSAGES: Record<string, string> = {
  NOT_AUTHENTICATED: "Your session has ended. Sign in again.",
  READ_ONLY_ROLE: "Your account can view deals but not change them.",
  DEAL_NOT_FOUND: "This deal does not exist or is not assigned to you.",
  STAGE_CONFLICT: "This deal has already moved to another stage. Reload the page and check before moving it again.",
  FOLLOW_UP_CONFLICT: "This follow-up has already changed. Reload the page to see the current one.",
  INVALID_TRANSITION: "A deal cannot move between those two stages.",
  REASON_REQUIRED: "Add a short reason so the history explains this move.",
  CLOSING_DATE_REQUIRED: "Choose a closing date between today and one year from now.",
  INVALID_DUE_DATE: "Choose a due date between today and one year from now.",
  NOTE_REQUIRED: "Write a note first.",
  ACTION_REQUIRED: "Describe the next step.",
  TEXT_TOO_LONG: "That text is too long.",
  NO_FOLLOW_UP: "There is no follow-up to complete.",
  DEAL_ENDED: "This deal has ended, so it cannot have a follow-up.",
  TOO_MANY_CHANGES: "Too many changes in a short time. Wait a minute and try again.",
};

function textValues(form: FormData) {
  return Object.fromEntries([...form].filter((e): e is [string, string] => typeof e[1] === "string" && !e[0].startsWith("$")));
}

async function runDealOperation<S extends z.ZodType>(
  form: FormData,
  schema: S,
  rpc: (input: z.output<S>) => [name: string, args: Record<string, unknown>],
  success: (input: z.output<S>) => string,
): Promise<FormState> {
  const values = textValues(form);
  const viewer = await findViewer();
  if (!viewer) return { status: "error", message: MESSAGES.NOT_AUTHENTICATED, values };
  if (viewer.role !== "agent") return { status: "error", message: MESSAGES.READ_ONLY_ROLE, values };

  const parsed = schema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Nothing was saved. Check the highlighted field.",
      fields: z.flattenError(parsed.error).fieldErrors as FormState["fields"],
      values,
    };
  }

  // The database function checks ownership and the workflow rules, and saves atomically.
  const supabase = await createClient();
  const [name, args] = rpc(parsed.data);
  const { error } = await supabase.rpc(name, args);
  if (error) {
    const known = MESSAGES[error.message];
    if (!known) console.error("Deal operation failed", { operation: name, code: error.code });
    return { status: "error", message: known ?? "Something went wrong and nothing was saved. Try again.", values };
  }
  revalidatePath("/", "layout");
  return { status: "ok", message: success(parsed.data) };
}

export async function moveStage(_: FormState, form: FormData): Promise<FormState> {
  return runDealOperation(
    form,
    moveStageSchema,
    (i) => ["move_deal_stage", {
      p_deal_id: i.dealId, p_expected_stage: i.expectedStage, p_new_stage: i.newStage,
      p_note: i.note, p_expected_close_on: i.expectedCloseOn,
    }],
    (i) => `Saved. The deal is now in ${STAGE_LABELS[i.newStage]}.`,
  );
}

export async function addNote(_: FormState, form: FormData): Promise<FormState> {
  return runDealOperation(form, addNoteSchema,
    (i) => ["add_deal_note", { p_deal_id: i.dealId, p_note: i.note }],
    () => "Note saved.");
}

export async function scheduleFollowUp(_: FormState, form: FormData): Promise<FormState> {
  return runDealOperation(form, scheduleFollowUpSchema,
    (i) => ["schedule_follow_up", { p_deal_id: i.dealId, p_action: i.action, p_due_on: i.dueOn }],
    (i) => `Next step saved for ${formatDay(i.dueOn)}.`);
}

export async function completeFollowUp(_: FormState, form: FormData): Promise<FormState> {
  return runDealOperation(form, completeFollowUpSchema,
    (i) => ["complete_follow_up", { p_deal_id: i.dealId, p_expected_action: i.expectedAction, p_note: i.note }],
    () => "Marked done. Set the next step so this deal does not slip.");
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const { email = "", password = "" } = textValues(form);
  const parsed = signInSchema.safeParse({ email, password });
  if (!parsed.success) {
    return { status: "error", fields: z.flattenError(parsed.error).fieldErrors, values: { email } };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const message =
      error.status === 429 ? "Too many sign-in attempts. Wait a few minutes and try again."
      : error.code === "invalid_credentials" ? "Email or password is incorrect."
      : "Sign-in is unavailable right now. Try again in a moment.";
    return { status: "error", message, values: { email } };
  }
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
