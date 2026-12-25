// npm run stack        start the local Supabase services and load the demo
// npm run stack:reset  restore the demo data
// npm run stack:down   stop and delete the local database
import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const path = (p) => fileURLToPath(new URL(p, root));
const URL_BASE = "http://127.0.0.1:36080";
const JWT_SECRET = "local-only-jwt-secret-that-is-not-used-anywhere-else";
export const LOCAL_PASSWORD = "local-demo-password";

const compose = (args, input) =>
  execFileSync("docker", ["compose", "-f", path("supabase/local/compose.yml"), ...args], {
    input, encoding: "utf8", stdio: [input === undefined ? "ignore" : "pipe", "pipe", "inherit"],
  });
const sql = (text) =>
  compose(["exec", "-T", "db", "psql", "-U", "postgres", "-h", "127.0.0.1", "-d", "postgres", "-qAt", "-v", "ON_ERROR_STOP=1"], text).trim();

function jwt(role) {
  const part = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = `${part({ alg: "HS256", typ: "JWT" })}.${part({ role, iss: "local", exp: 4102444800 })}`;
  return `${body}.${createHmac("sha256", JWT_SECRET).update(body).digest("base64url")}`;
}

async function waitFor(url, headers) {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url, { headers })).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`${url} did not become ready`);
}

const command = process.argv[2] ?? "up";
if (command === "down") {
  compose(["down", "--volumes"]);
} else if (command === "reset") {
  sql("select private.reset_demo_data();");
} else {
  compose(["up", "-d", "--wait"]);
  const admin = { authorization: `Bearer ${jwt("service_role")}`, "content-type": "application/json" };
  await waitFor(`${URL_BASE}/auth/v1/health`);

  for (const name of ["daniel", "marcus", "priya"]) {
    const res = await fetch(`${URL_BASE}/auth/v1/admin/users`, {
      method: "POST", headers: admin,
      body: JSON.stringify({ email: `${name}@dealflow.example`, password: LOCAL_PASSWORD, email_confirm: true }),
    });
    if (!res.ok && res.status !== 422) throw new Error(`Creating ${name}: ${res.status} ${await res.text()}`);
  }

  if (sql("select to_regclass('public.deals') is null") === "t") {
    const dir = path("supabase/migrations/");
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) sql(readFileSync(dir + file, "utf8"));
  }
  sql("select private.reset_demo_data(); notify pgrst, 'reload schema';");
  await waitFor(`${URL_BASE}/rest/v1/rpc/health_check`, { authorization: `Bearer ${jwt("anon")}` });

  // `next dev` reads this file; `next build` and hosted deployments do not.
  writeFileSync(path(".env.development.local"), `SUPABASE_URL=${URL_BASE}\nSUPABASE_PUBLISHABLE_KEY=${jwt("anon")}\n`);
  console.log("Local stack ready. Sign in as daniel@, marcus@ or priya@dealflow.example; the password is in scripts/local-stack.mjs.");
}
