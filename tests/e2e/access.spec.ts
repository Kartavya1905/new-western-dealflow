import { expect, test } from "@playwright/test";
import { apiAs, dealId, dealUrl, session } from "./helpers";

test.describe("signed out", () => {
  for (const path of ["/", "/pipeline", dealUrl("P001")]) {
    test(`${path.split("/")[1] || "home"} sends visitors to sign in`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
    });
  }
  test("a wrong password gets one generic message", async ({ page }) => {
    await page.goto("/login");
    for (const email of ["daniel@dealflow.example", "nobody@dealflow.example"]) {
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill("not-the-password");
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
    }
  });
});

test.describe("manager", () => {
  test.use(session("priya"));
  test("sees every agent's deals but no controls to change them", async ({ page }) => {
    await page.goto(dealUrl("P025"));
    await expect(page.getByText("Only Marcus Reed can change it.")).toBeVisible();
    await expect(page.getByRole("region", { name: "What happened" }).getByText("Moved to $206,000. No answer since.")).toBeVisible();
    await expect(page.locator("main form")).toHaveCount(0);
  });
  test("overview counts match the deals behind them", async ({ page }) => {
    // Retried as a whole: another test may move a deal between the two page loads.
    await expect(async () => {
      await page.goto("/");
      const rows = page.getByRole("region", { name: "Pipeline by stage" }).locator("tbody tr");
      await expect(rows).toHaveCount(5); // the page streams in, so wait for real content
      const counts = await rows.locator("td:nth-of-type(1)").allInnerTexts();
      await page.goto("/pipeline");
      const columns = page.locator("section[aria-labelledby^=stage-]");
      await expect(columns).toHaveCount(5);
      const cards = await columns.evaluateAll((s) => s.map((x) => String(x.querySelectorAll("li").length)));
      expect(cards).toEqual(counts);
    }).toPass({ timeout: 15_000 });
  });
});

test.describe("straight to the API with a valid token, skipping the app", () => {
  test("Daniel reads and changes nothing of Marcus's", async () => {
    const api = await apiAs("daniel");
    const id = dealId("P021");
    expect((await api.from("deals").select("id").eq("id", id)).data).toEqual([]);
    expect((await api.from("deal_activities").select("id").eq("deal_id", id)).data).toEqual([]);
    expect((await api.rpc("add_deal_note", { p_deal_id: id, p_note: "x" })).error?.message).toBe("DEAL_NOT_FOUND");
  });
  test("nobody can write to tables, change roles or skip stages", async () => {
    for (const name of ["daniel", "priya"] as const) {
      const api = await apiAs(name);
      const writes = await Promise.all([
        api.from("deals").update({ stage: "CLOSED" }).eq("id", dealId("P009")),
        api.from("deals").update({ owner_id: dealId("P009") }).eq("id", dealId("P021")),
        api.from("deals").delete().eq("id", dealId("P009")),
        api.from("deal_activities").delete().eq("deal_id", dealId("P009")),
        api.from("profiles").update({ role: "manager" }).eq("full_name", "Daniel Brooks"),
      ]);
      expect(writes.map((w) => w.error?.code)).toEqual(Array(5).fill("42501"));
    }
    const daniel = await apiAs("daniel");
    const skip = await daniel.rpc("move_deal_stage", { p_deal_id: dealId("P015"), p_expected_stage: "LEAD", p_new_stage: "CLOSED" });
    expect(skip.error?.message).toBe("INVALID_TRANSITION");
  });
  test("two simultaneous moves: exactly one wins and history records it once", async () => {
    const api = await apiAs("marcus");
    const id = dealId("P026");
    const move = () => api.rpc("move_deal_stage", { p_deal_id: id, p_expected_stage: "LEAD", p_new_stage: "EVALUATION" });
    const results = await Promise.all([move(), move(), move()]);
    expect(results.map((r) => r.error?.message ?? "ok").sort()).toEqual(["STAGE_CONFLICT", "STAGE_CONFLICT", "ok"]);
    const { data } = await api.from("deal_activities").select("id").eq("deal_id", id).eq("activity_type", "STAGE_CHANGED");
    expect(data).toHaveLength(1);
  });
  test("Priya cannot use the write functions, and the reset is unreachable", async () => {
    const api = await apiAs("priya");
    expect((await api.rpc("add_deal_note", { p_deal_id: dealId("P021"), p_note: "x" })).error?.message).toBe("READ_ONLY_ROLE");
    expect((await api.rpc("reset_demo_data")).error).toBeTruthy();
    expect((await api.schema("private" as never).rpc("reset_demo_data" as never)).error).toBeTruthy();
  });
  test("anonymous callers get nothing and cannot sign up", async () => {
    const api = await apiAs();
    expect((await api.from("deals").select("id")).error?.code).toBe("42501");
    expect((await api.rpc("add_deal_note", { p_deal_id: dealId("P001"), p_note: "x" })).error?.code).toBe("42501");
    expect((await api.auth.signUp({ email: "new@dealflow.example", password: "a-long-password" })).error?.code).toBe("signup_disabled");
  });
});

test("security headers are set, session cookies are hidden from scripts", async ({ browser }) => {
  const context = await browser.newContext(session("daniel"));
  const page = await context.newPage();
  const response = await page.goto("/");
  const headers = response!.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic';/);
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
  const auth = (await context.cookies()).filter((c) => c.name.includes("auth-token"));
  expect(auth.length).toBeGreaterThan(0);
  expect(auth.every((c) => c.httpOnly && c.sameSite === "Lax")).toBe(true);
  await context.close();
});

test("signing out ends the session", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("marcus@dealflow.example");
  await page.getByLabel("Password").fill("local-demo-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/pipeline");
  await expect(page).toHaveURL(/\/login$/);
});
