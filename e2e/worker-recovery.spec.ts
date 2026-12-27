import { expect, test } from "@playwright/test";
import { productScenarios } from "../tests/fixtures/product-reliability";

test("analysis recovers from a cancelled worker and malformed input", async ({ page }) => {
  const workerUrls: string[] = [];
  page.on("worker", worker => workerUrls.push(worker.url()));
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    let starts = 0;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        if (++starts === 1) {
          // Stop the first worker before it can report readiness.
          this.terminate();
        }
      }
    };
  });
  await page.goto("/demo/analyze");
  const original = page.getByLabel("Original specification");
  const updated = page.getByLabel("Updated specification");
  const scenario = productScenarios[0];
  await original.setInputFiles({ name: "original.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(scenario.before)) });
  await updated.setInputFiles({ name: "updated.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(scenario.after)) });
  await page.getByRole("button", { name: "Compare specifications" }).click();
  await page.getByRole("button", { name: "Cancel analysis" }).click();
  await updated.setInputFiles({ name: "invalid.json", mimeType: "application/json", buffer: Buffer.from("{broken") });
  await page.getByRole("button", { name: "Compare specifications" }).click();
  await expect(page.getByRole("alert")).toBeVisible({ timeout: 60000 });
  await updated.setInputFiles({ name: "updated.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(scenario.after)) });
  await page.getByRole("button", { name: "Compare specifications" }).click();
  await expect(page.getByRole("heading", { name: "Version comparison" })).toBeVisible({ timeout: 60000 });
  const workerUrl = workerUrls.at(-1);
  expect(workerUrl).toBeTruthy();
  if (!workerUrl) throw new Error("Analysis worker URL was not observed.");
  const asset = await page.request.get(workerUrl);
  expect(asset.ok()).toBeTruthy();
  expect(asset.headers()["content-type"]).toMatch(/javascript/);
});
