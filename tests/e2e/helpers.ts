import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export const session = (name: "daniel" | "marcus" | "priya") => ({ storageState: `test-results/.auth/${name}.json` });

/** Seeded deals have ids derived from their reference. */
export function dealUrl(ref: string) {
  const h = createHash("md5").update(`dealflow:${ref}`).digest("hex");
  return `/deals/${[h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-")}`;
}
export const dealId = (ref: string) => dealUrl(ref).split("/")[2]!;

/** What an attacker with a valid login has: the API and their own token, no app in between. */
export async function apiAs(name?: "daniel" | "marcus" | "priya") {
  const client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  if (name) {
    const { error } = await client.auth.signInWithPassword({ email: `${name}@dealflow.example`, password: "local-demo-password" });
    if (error) throw error;
  }
  return client;
}
