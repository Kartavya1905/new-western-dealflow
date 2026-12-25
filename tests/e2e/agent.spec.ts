import { expect, test } from "@playwright/test";
import { apiAs, dealId, dealUrl, session } from "./helpers";

test.use(session("daniel"));

const inDays = (n: number) =>
  new Date(Date.parse(`${new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date())}T00:00:00Z`) + n * 86_400_000)
    .toISOString().slice(0, 10);

test("moves a deal from evaluation to closed, and it survives a reload", async ({ page }) => {
  await page.goto(dealUrl("P003"));
  const history = page.getByRole("region", { name: "What happened" });

  await page.getByRole("button", { name: "Move to Offer sent" }).click();
  await page.getByLabel("Note (optional)").fill("Offered $310,000");
  await page.getByRole("button", { name: /^Confirm/ }).click();
  await expect(page.getByText("Saved. The deal is now in Offer sent.")).toBeVisible();

  await page.getByRole("button", { name: "Move to Under contract" }).click();
  await page.getByLabel("Expected closing date").fill(inDays(5));
  await page.getByRole("button", { name: /^Confirm/ }).click();
  await expect(page.getByText("Closing in 5 days")).toBeVisible();

  await page.getByRole("button", { name: "Move to Closed" }).click();
  await page.getByRole("button", { name: /^Confirm/ }).click();
  await expect(page.getByText(/Closed is final/)).toBeVisible();

  await page.reload();
  await expect(history.getByText("Moved from Evaluation to Offer sent")).toBeVisible();
  await expect(history.getByText("Offered $310,000")).toBeVisible();
  await expect(history.getByText("Moved from Under contract to Closed")).toBeVisible();
  await expect(page.getByRole("button", { name: /Move to/ })).toHaveCount(0);
});

test("completes an overdue follow-up, sets the next one, and the deal stops being overdue", async ({ page }) => {
  await page.goto(dealUrl("P002"));
  await expect(page.getByText("Overdue 2 days")).toBeVisible();

  await page.getByLabel("Outcome (optional)").fill("Roof is 4 years old");
  await page.getByRole("button", { name: "Mark done" }).click();
  await expect(page.getByText(/^Marked done/)).toBeVisible();
  await expect(page.getByText("No next step", { exact: true })).toBeVisible();

  await page.getByLabel("What will you do next?").fill("Book the walkthrough");
  await page.getByLabel("Due").fill(inDays(3));
  await page.getByRole("button", { name: "Save next step" }).click();
  await expect(page.getByText(/^Next step saved/)).toBeVisible();

  await page.reload();
  await expect(page.getByText("On track")).toBeVisible();
  await expect(page.getByRole("region", { name: "Next step" }).getByText("Book the walkthrough")).toBeVisible();
  await expect(page.getByText("Return seller's voicemail about the roof. Outcome: Roof is 4 years old")).toBeVisible();
});

test("saves a note as text, never as markup", async ({ page }) => {
  await page.goto(dealUrl("P008"));
  await expect(page.getByText("Quiet 5 days")).toBeVisible();
  const note = `<img src=x onerror="document.title='hacked'"> attorney called`;
  await page.getByLabel("Note", { exact: true }).fill(note);
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByText("Note saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByText(note)).toBeVisible();
  await expect(page.getByText("On track")).toBeVisible();
  expect(await page.title()).not.toBe("hacked");
});

test("explains a rejected change, keeps what was typed, and saves nothing", async ({ page }) => {
  await page.goto(dealUrl("P005"));
  await page.getByText("Replace the next step").click();
  await page.getByLabel("What will you do next?").fill("Call Priscilla");
  // Bypass the browser's own date check to reach the server's.
  await page.getByLabel("Due").evaluate((el) => el.removeAttribute("min"));
  await page.getByLabel("Due").fill(inDays(-1));
  await page.getByRole("button", { name: "Save next step" }).click();
  await expect(page.getByText("Choose a due date between today and one year from now.")).toBeVisible();
  await expect(page.getByLabel("What will you do next?")).toHaveValue("Call Priscilla");
  await page.reload();
  await expect(page.getByRole("region", { name: "What happened" }).getByText("Call Priscilla")).toHaveCount(0);
});

test("a second tab cannot move a deal that has already moved", async ({ page, context }) => {
  const stale = await context.newPage();
  await stale.goto(dealUrl("P001"));
  await stale.getByRole("button", { name: "Move to Evaluation" }).click();

  await page.goto(dealUrl("P001"));
  await page.getByRole("button", { name: "Move to Evaluation" }).click();
  await page.getByRole("button", { name: /^Confirm/ }).click();
  await expect(page.getByText("Saved. The deal is now in Evaluation.")).toBeVisible();

  await stale.getByRole("button", { name: /^Confirm/ }).click();
  await expect(stale.getByText(/already moved to another stage/)).toBeVisible();
});

test("cannot open or tamper with another agent's deal", async ({ page }) => {
  await page.goto(dealUrl("P021"));
  await expect(page.getByRole("heading", { name: "Nothing here" })).toBeVisible();

  await page.goto(dealUrl("P013"));
  // Hydration restores hidden inputs, so tamper only once the page is interactive.
  await page.waitForLoadState("networkidle");
  await page.getByRole("region", { name: "Add a note" }).locator("input[name=dealId]").evaluate((el, id) => { (el as HTMLInputElement).value = id; }, dealId("P021"));
  await page.getByLabel("Note", { exact: true }).fill("forged");
  await page.getByRole("button", { name: "Save note" }).click();
  // Whatever the message says, the forged note must not exist on Marcus's deal.
  const marcus = await apiAs("marcus");
  expect((await marcus.from("deal_activities").select("id").eq("deal_id", dealId("P021")).eq("note", "forged")).data).toEqual([]);
  await expect(page.getByText("This deal does not exist or is not assigned to you.")).toBeVisible();
});

test("search and filters narrow the pipeline", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByLabel("Search").fill("oduya");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/q=oduya/);
  await expect(page.getByRole("link", { name: /6302 Maple Ct/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Hickory/ })).toHaveCount(0);
});
