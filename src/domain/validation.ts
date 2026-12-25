import { z } from "zod";
import { STAGES } from "./stages";

/** Input shapes. Unknown keys (owner_id, role, ...) are dropped and never reach the database. */

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .transform((v) => v || null)
    .nullish()
    .transform((v) => v ?? null);

const day = (message: string) => z.iso.date({ error: message });

/** Any id Postgres accepts as a uuid. z.uuid() also checks version bits, which rejected valid seeded ids. */
const dealId = z.guid();

export const moveStageSchema = z.object({
  dealId,
  expectedStage: z.enum(STAGES),
  newStage: z.enum(STAGES, { error: "Choose a stage." }),
  note: optionalText(1000, "The note"),
  expectedCloseOn: z
    .union([z.literal(""), day("Enter a valid closing date.")])
    .nullish()
    .transform((v) => v || null),
});

export const addNoteSchema = z.object({
  dealId,
  note: z.string().trim().min(1, "Write a note first.").max(1000, "The note must be 1000 characters or fewer."),
});

export const scheduleFollowUpSchema = z.object({
  dealId,
  action: z
    .string()
    .trim()
    .min(1, "Describe the next step.")
    .max(200, "The next step must be 200 characters or fewer."),
  dueOn: day("Choose a due date."),
});

export const completeFollowUpSchema = z.object({
  dealId,
  expectedAction: z.string().min(1).max(200),
  note: optionalText(700, "The outcome"),
});

export const signInSchema = z.object({
  email: z.email("Enter a valid email address.").max(254),
  password: z.string().min(1, "Enter your password.").max(200),
});
