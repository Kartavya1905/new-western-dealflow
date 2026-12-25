import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const migrations = new URL("../../supabase/migrations/", import.meta.url);

export const USERS = {
  daniel: "00000000-0000-4000-8000-000000000001",
  marcus: "00000000-0000-4000-8000-000000000002",
  priya: "00000000-0000-4000-8000-000000000003",
  stranger: "00000000-0000-4000-8000-000000000004", // signed in, but has no profile
} as const;
export type User = keyof typeof USERS;

/** Real Postgres (compiled to WebAssembly) running the real migrations.
 *  Only Supabase's own pieces are stubbed: the API roles, auth.users, auth.uid(),
 *  and the default privileges that make new tables wide open unless revoked. */
export async function createDatabase() {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text unique);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  `);
  for (const file of readdirSync(migrations).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(new URL(file, migrations), "utf8"));
  }
  for (const [name, id] of Object.entries(USERS)) {
    await db.query("insert into auth.users values ($1, $2)", [id, `${name}@dealflow.example`]);
  }
  await db.exec("select private.reset_demo_data()");

  /** Runs one statement exactly as the API would for this caller. */
  async function as<T = Record<string, unknown>>(user: User | "anon", sql: string, params: unknown[] = []) {
    return db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user === "anon" ? "" : USERS[user]]);
      await tx.exec(`set local role ${user === "anon" ? "anon" : "authenticated"}`);
      return (await tx.query<T>(sql, params)).rows;
    });
  }
  async function admin<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
    return (await db.query<T>(sql, params)).rows;
  }
  async function dealId(ref: string) {
    const [row] = await admin<{ id: string }>("select id from public.deals where property_reference = $1", [ref]);
    if (!row) throw new Error(`No deal ${ref}`);
    return row.id;
  }
  /** Everything a write could change, for asserting that a rejected write changed nothing. */
  async function snapshot(id: string) {
    const [deal] = await admin("select * from public.deals where id = $1", [id]);
    const history = await admin("select * from public.deal_activities where deal_id = $1 order by id", [id]);
    return { deal, history };
  }
  return { db, as, admin, dealId, snapshot };
}
export type Database = Awaited<ReturnType<typeof createDatabase>>;

export const MOVE = "select public.move_deal_stage($1, $2, $3, $4, $5)";
export const NOTE = "select public.add_deal_note($1, $2)";
export const SCHEDULE = "select public.schedule_follow_up($1, $2, $3)";
export const COMPLETE = "select public.complete_follow_up($1, $2, $3)";
export const today = "(now() at time zone 'America/Chicago')::date";
