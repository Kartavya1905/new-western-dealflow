import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

/** Proves the app can reach the database. Returns no data. A daily call also
 *  keeps the free Supabase project from pausing while the demo is idle. */
export async function GET() {
  try {
    const { url, key } = supabaseEnv();
    const supabase = createClient(url, key, { auth: { persistSession: false } });
    const { data, error } = await supabase.rpc("health_check");
    if (error || data !== true) throw new Error(error?.code ?? "unexpected response");
    return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Health check failed", error instanceof Error ? error.message : "unknown");
    return Response.json({ status: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
