import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";

/** Restore the demo, then sign in once per user through the real form. */
export default async function setup() {
  execFileSync(process.execPath, ["scripts/local-stack.mjs", "reset"], { stdio: "inherit" });
  const browser = await chromium.launch({ channel: process.env.CI ? undefined : "chrome" });
  await Promise.all(["daniel", "marcus", "priya"].map(async (name) => {
    const page = await browser.newPage({ baseURL: "http://localhost:3601" });
    await page.goto("/");
    await page.getByLabel("Email").fill(`${name}@dealflow.example`);
    await page.getByLabel("Password").fill("local-demo-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByRole("heading", { level: 1, name: /active deals/ }).waitFor();
    await page.context().storageState({ path: `test-results/.auth/${name}.json` });
  }));
  await browser.close();
}
