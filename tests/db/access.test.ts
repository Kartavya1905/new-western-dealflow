import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { COMPLETE, createDatabase, MOVE, NOTE, SCHEDULE, USERS, type Database } from "./harness";

let t: Database;
beforeAll(async () => { t = await createDatabase(); });
beforeEach(async () => { await t.admin("select private.reset_demo_data()"); });

const count = async (who: Parameters<Database["as"]>[0], table: string) =>
  (await t.as<{ n: number }>(who, `select count(*)::int as n from public.${table}`))[0]?.n;

describe("reading", () => {
  it("shows Daniel only his own deals and their history", async () => {
    const owners = await t.as<{ owner_id: string }>("daniel", "select distinct owner_id from public.deals");
    expect(owners).toEqual([{ owner_id: USERS.daniel }]);
    expect(await count("daniel", "deals")).toBe(20);
    const foreign = await t.as("daniel", "select 1 from public.deal_activities where actor_id = $1", [USERS.marcus]);
    expect(foreign).toHaveLength(0);
  });
  it("hides another agent's deal even when its id is known", async () => {
    const id = await t.dealId("P021");
    expect(await t.as("daniel", "select * from public.deals where id = $1", [id])).toHaveLength(0);
    expect(await t.as("daniel", "select * from public.deal_activities where deal_id = $1", [id])).toHaveLength(0);
  });
  it("shows Priya the whole team", async () => {
    expect(await count("priya", "deals")).toBe(30);
    expect(await count("priya", "profiles")).toBe(3);
    expect(await count("daniel", "profiles")).toBe(1);
  });
  it("shows nothing to a signed-in user without a profile, and refuses anonymous callers", async () => {
    expect(await count("stranger", "deals")).toBe(0);
    expect(await count("stranger", "deal_activities")).toBe(0);
    for (const table of ["deals", "deal_activities", "profiles"]) {
      await expect(t.as("anon", `select * from public.${table}`)).rejects.toThrow(/permission denied/);
    }
  });
});

describe("writing around the workflow", () => {
  it.each([
    ["change a stage", "update public.deals set stage = 'CLOSED'"],
    ["take ownership", `update public.deals set owner_id = '${USERS.daniel}'`],
    ["delete a deal", "delete from public.deals"],
    ["insert a deal", "insert into public.deals (owner_id) select id from public.profiles"],
    ["forge history", "insert into public.deal_activities (deal_id, actor_id, activity_type) select id, owner_id, 'NOTE_ADDED' from public.deals"],
    ["rewrite history", "update public.deal_activities set note = 'edited'"],
    ["erase history", "delete from public.deal_activities"],
    ["promote themselves", "update public.profiles set role = 'manager'"],
    ["create a profile", `insert into public.profiles values ('${USERS.stranger}', 'X', 'manager')`],
    ["read the transition table", "select * from private.stage_transitions"],
    ["reset the demo", "select private.reset_demo_data()"],
    ["call an internal helper", "select private.lock_own_deal(gen_random_uuid())"],
  ])("nobody can %s directly", async (_label, sql) => {
    for (const who of ["daniel", "priya", "stranger", "anon"] as const) {
      await expect(t.as(who, sql)).rejects.toThrow(/permission denied/);
    }
  });
});

describe("workflow functions", () => {
  const attempts = (id: string): [string, unknown[]][] => [
    [MOVE, [id, "EVALUATION", "OFFER_SENT", "note", null]],
    [NOTE, [id, "note"]],
    [SCHEDULE, [id, "Call", "2999-01-01"]],
    [COMPLETE, [id, "Get a second bid for the kitchen", null]],
  ];
  it.each([
    ["daniel", "DEAL_NOT_FOUND"],
    ["priya", "READ_ONLY_ROLE"],
    ["stranger", "READ_ONLY_ROLE"],
    ["anon", "permission denied"],
  ] as const)("reject %s on Marcus's deal and change nothing", async (who, message) => {
    const id = await t.dealId("P021");
    const before = await t.snapshot(id);
    for (const [sql, params] of attempts(id)) {
      await expect(t.as(who, sql, params)).rejects.toThrow(message);
    }
    expect(await t.snapshot(id)).toEqual(before);
  });
  it("answers the same for a foreign deal and one that does not exist", async () => {
    await expect(t.as("daniel", NOTE, ["00000000-0000-4000-8000-00000000dead", "x"])).rejects.toThrow("DEAL_NOT_FOUND");
  });
});

it("every public table has row level security on", async () => {
  const open = await t.admin(
    "select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
  expect(open).toEqual([]);
});

it("every SECURITY DEFINER function pins its search path", async () => {
  const unsafe = await t.admin(
    `select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
     and prosecdef and not coalesce(proconfig::text like '%search_path=%', false)`);
  expect(unsafe).toEqual([]);
});
