import { expect, test } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import { unzipSync } from "fflate";

test("generate, inspect, export and reopen a fictional regression plan", async ({ page }) => {
  test.setTimeout(60_000);
  async function capture(name: string) {
    if (!process.env.CAPTURE_PHASE5) return;
    await mkdir("docs/screenshots/phase-5", { recursive: true });
    await page.screenshot({ path: "docs/screenshots/phase-5/" + name + ".png" });
  }
  await page.goto("/demo/dependencies");
  await page.getByText("Examples", { exact: true }).click();
  await page.getByRole("button", { name: "Load payment example" }).click();
  await expect(page.locator(".flow-node").filter({ hasText: "Payment Service" })).toBeVisible();
  await page.getByRole("link", { name: "Changes", exact: true }).click();
  await page.getByRole("link", { name: "Payment Processing API" }).click();
  await page.getByRole("link", { name: "Generate regression tests" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Consumer expectations", { exact: true })).toBeVisible();
  const consumer = dialog.getByRole("checkbox", { name: /Payment Service/ });
  await expect(consumer).toBeVisible();
  await consumer.check();
  await capture("02-generate-test-plan");
  await dialog.getByRole("button", { name: "Generate plan" }).click();
  await expect(page.getByRole("heading", { name: "Test plan details" })).toBeVisible();
  await capture("01-regression-tests");
  await page.locator(".plan-scenarios").scrollIntoViewIfNeeded();
  await capture("03-test-plan-details");
  await page.getByRole("button", { name: /Generated/ }).first().click();
  await page.getByRole("button", { name: "Generated code" }).click();
  await expect(page.locator(".scenario-detail pre")).toContainText("preserves the expected contract behavior");
  await page.locator(".scenario-detail pre").scrollIntoViewIfNeeded();
  await capture("04-generated-code");
  await page.getByRole("button", { name: "Fixture preview" }).click();
  await expect(page.locator(".scenario-detail pre")).toContainText('"synthetic": true');
  await page.getByRole("button", { name: /Manual review/ }).click();
  await expect(page.locator(".scenario-detail")).toContainText(/provider|integration|review/i);
  await page.locator(".scenario-detail").scrollIntoViewIfNeeded();
  await capture("06-manual-review");
  await page.getByRole("button", { name: "Export preview" }).click();
  await capture("05-export-preview");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download ZIP" }).click();
  const download = await downloadPromise;
  const path = await download.path();
  if (!path) throw new Error("Download unavailable");
  const archive = unzipSync(await readFile(path));
  expect(Object.keys(archive)).toContain("scenario-001.test.ts");
  expect(Object.keys(archive)).toContain("manual-review.md");
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Test plan details" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("heading", { name: "Regression Tests" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await capture("07-mobile-tests");
});

test("generate from impact explorer and confirm deletion", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/demo/dependencies");
  await page.getByText("Examples", { exact: true }).click();
  await page.getByRole("button", { name: "Load payment example" }).click();
  await expect(page.locator(".flow-node").filter({ hasText: "Payment Service" })).toBeVisible();
  await page.getByRole("link", { name: "Changes", exact: true }).click();
  await page.getByRole("link", { name: "Payment Processing API" }).click();
  await page.getByRole("link", { name: "Analyze impact" }).click();
  const finding = page.getByLabel("Schema finding");
  const id = await finding.locator("option").filter({ hasText: /existing response property was removed/i }).getAttribute("value");
  if (!id) throw new Error("Removed field missing");
  await finding.selectOption(id);
  await page.getByRole("link", { name: "Generate regression tests" }).click();
  await page.getByRole("dialog").getByRole("checkbox", { name: /Payment Service/ }).check();
  await page.getByRole("button", { name: "Generate plan" }).click();
  await expect(page.getByRole("heading", { name: "Test plan details" })).toBeVisible();
  await page.getByRole("button", { name: "Delete plan" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete plan" }).click();
  await expect(page.getByRole("heading", { name: "No saved plans yet" })).toHaveCount(0);
  await expect(page.getByText("No saved plans yet.")).toBeVisible();
});

test("version 3 migration preserves existing stores", async ({ page }) => {
  await page.goto("/demo/settings");
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const deletion = indexedDB.deleteDatabase("contractgraph-intelligence");
      deletion.onsuccess = () => resolve(); deletion.onerror = () => reject(deletion.error);
    });
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("contractgraph-intelligence", 3);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const name of ["versions", "comparisons"]) {
          const store = db.createObjectStore(name, { keyPath: "id" });
          store.createIndex("apiId", "apiId"); store.put({ id: "preserve", apiId: "example" });
        }
        db.createObjectStore("dependencyGraph").put({ nodes: [], edges: [], positions: { node: { x: 12, y: 34 } } }, "workspace");
      };
      req.onsuccess = () => { req.result.close(); resolve(); }; req.onerror = () => reject(req.error);
    });
  });
  await page.goto("/demo/tests");
  const data = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("contractgraph-intelligence", 4);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains("regressionPlans")) req.result.createObjectStore("regressionPlans", { keyPath: "id" }); };
      req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
    });
    try {
      const tx = db.transaction(["versions", "comparisons", "dependencyGraph", "regressionPlans"]);
      return await Promise.all(["versions", "comparisons", "dependencyGraph", "regressionPlans"].map((name) => new Promise<unknown>((resolve, reject) => {
        const req = tx.objectStore(name).getAll(); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
      })));
    } finally { db.close(); }
  });
  expect(data[0]).toEqual([{ id: "preserve", apiId: "example" }]);
  expect(data[1]).toEqual([{ id: "preserve", apiId: "example" }]);
  expect(data[2]).toEqual([{ nodes: [], edges: [], positions: { node: { x: 12, y: 34 } } }]);
});
