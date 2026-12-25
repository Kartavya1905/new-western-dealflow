import { readFileSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// `npm run stack` writes this file. The tests refuse to run against anything but the local stack.
const env = Object.fromEntries(
  readFileSync(".env.development.local", "utf8").trim().split("\n").map((l) => l.split(/=(.*)/s).slice(0, 2) as [string, string]),
);
if (!env.SUPABASE_URL?.startsWith("http://127.0.0.1:")) throw new Error("End-to-end tests change data and only run against the local stack.");
Object.assign(process.env, env);

// Locally: the Chrome that is already installed. CI: the browser Playwright installs.
const channel = process.env.CI ? undefined : "chrome";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/setup.ts",
  workers: 2,
  timeout: 20_000,
  fullyParallel: true,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["github"]] : [["list"]],
  use: { baseURL: "http://localhost:3601", trace: process.env.CI ? "retain-on-failure" : "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], channel } }],
  webServer: {
    command: "npx next start -p 3601",
    url: "http://localhost:3601/api/health",
    env,
    reuseExistingServer: !process.env.CI,
  },
});
