import { chromium } from "@playwright/test";
import { config } from "dotenv";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

config({ path: ".env.local" });

const PORT = process.env.PORT || 3000;
const BASE_URL = `http://localhost:${PORT}`;
const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_JSON = join(__dirname, "../.runtime-audit/render-audit.json");

const MONITORED = [
  "AppSidebar",
  "SidebarMainNav",
  "HomeRecentProjects",
  "HomeRecentChats",
  "HomeStatsRow",
  "ImageStudioWorkspace",
];

async function waitForAudit(page) {
  await page.waitForFunction(
    () => typeof window.__RENDER_AUDIT__ !== "undefined",
    undefined,
    { timeout: 30_000 }
  );
}

async function runScenario(page, name, action) {
  await page.evaluate((scenario) => {
    window.__RENDER_AUDIT__?.reset();
    window.__RENDER_AUDIT__?.setScenario(scenario);
  }, name);

  await action();

  await page.waitForTimeout(4000);

  return page.evaluate((scenario) => {
    return window.__RENDER_AUDIT__?.snapshot(scenario);
  }, name);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const consoleFlags = [];
  page.on("console", (message) => {
    const text = message.text();
    if (
      MONITORED.some((name) => text.includes(name)) &&
      (text.includes("Re-rendered") ||
        text.includes("different") ||
        text.includes("hook"))
    ) {
      consoleFlags.push({ text, type: message.type() });
    }
  });

  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await waitForAudit(page);
  await page.waitForTimeout(3500);

  const scenarios = [];

  scenarios.push(
    await page.evaluate(() => window.__RENDER_AUDIT__?.snapshot("initial-load"))
  );

  scenarios.push(
    await runScenario(page, "home-open", async () => {
      await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
      await page.waitForTimeout(3500);
    })
  );

  scenarios.push(
    await runScenario(page, "sidebar-switch", async () => {
      await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
      await page.waitForTimeout(800);
      await page.goto(`${BASE_URL}/queue`, { waitUntil: "networkidle" });
      await page.waitForTimeout(800);
      await page.goto(`${BASE_URL}/studio`, { waitUntil: "networkidle" });
      await page.waitForTimeout(800);
      await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    })
  );

  scenarios.push(
    await runScenario(page, "studio-open", async () => {
      await page.goto(`${BASE_URL}/studio`, { waitUntil: "networkidle" });
      await page.waitForTimeout(1500);
    })
  );

  scenarios.push(
    await runScenario(page, "queue-open", async () => {
      await page.goto(`${BASE_URL}/queue`, { waitUntil: "networkidle" });
      await page.waitForTimeout(1500);
    })
  );

  const finalState = await page.evaluate(() => window.__RENDER_AUDIT__?.getState());

  mkdirSync(dirname(OUT_JSON), { recursive: true });
  writeFileSync(
    OUT_JSON,
    JSON.stringify({ scenarios, finalState, consoleFlags }, null, 2),
    "utf8"
  );

  await browser.close();
  console.log(`Wrote ${OUT_JSON}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
