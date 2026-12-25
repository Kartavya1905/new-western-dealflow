import "server-only";
import { z } from "zod";

const schema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(1)
    // This app needs no privileged key, so refuse to run with one.
    .refine((key) => !key.startsWith("sb_secret_"), "must be the publishable key, not a secret key"),
});

export function supabaseEnv() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    // Names and reasons only. Never values.
    const problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Environment is not configured. ${problems}`);
  }
  return { url: parsed.data.SUPABASE_URL, key: parsed.data.SUPABASE_PUBLISHABLE_KEY };
}

/** The browser never needs the session tokens, so scripts cannot read them. */
export const SESSION_COOKIE = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.VERCEL === "1",
  path: "/",
} as const;
