import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { dealUrl, session } from "./helpers";

const pages = [
  ["daniel", "today", "/"], ["daniel", "pipeline", "/pipeline"], ["daniel", "deal", dealUrl("P010")],
  ["priya", "overview", "/"], ["priya", "team-pipeline", "/pipeline"], ["priya", "deal", dealUrl("P010")],
] as const;

for (const [user, name, path] of pages) {
  test(`${user} ${name}: no sideways scroll, accessibility violations or console errors`, async ({ browser }) => {
    test.setTimeout(60_000); // four page loads and two full accessibility scans
    const context = await browser.newContext(session(user));
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(e.message));
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      if (width !== 768) await page.screenshot({ path: `shots/${user}-${name}-${width}.png`, fullPage: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `overflow at ${width}px`).toBe(0);
      // The page margin can absorb a table that is slightly too wide, so check tables directly.
      const wide = await page.locator("table").evaluateAll((all) => all.map((t) => t.scrollWidth - t.parentElement!.clientWidth).filter((n) => n > 0));
      expect(wide, `tables wider than their box at ${width}px`).toEqual([]);
      if (width === 390 || width === 1280) {
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
      }
    }
    expect(errors).toEqual([]);
    await context.close();
  });
}

test("the main flow works with the keyboard alone", async ({ browser }) => {
  const context = await browser.newContext(session("daniel"));
  const page = await context.newPage();
  await page.goto(dealUrl("P020"));
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.getByRole("button", { name: "Move to Negotiation" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab"); // Mark as lost
  await page.keyboard.press("Tab"); // Note
  await page.keyboard.type("Countered at $104,000");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Saved. The deal is now in Negotiation.")).toBeVisible();
  await context.close();
});
