import { expect, test } from "@playwright/test";
import { productScenarios } from "../tests/fixtures/product-reliability";

test("analysis recovers from a cancelled worker and malformed input", async ({ page }) => {
  const workerUrls: string[] = [];
  page.on("worker", worker => workerUrls.push(worker.url()));
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    let cancelled = false;
    window.Worker = class extends NativeWorker {
      override postMessage(message: unknown, options?: Transferable[] | StructuredSerializeOptions) {
        if (!cancelled && typeof message === "object" && message !== null && "kind" in message && message.kind === "compare") {
          cancelled = true;
          document.documentElement.dataset.compareIntercepted = "true";
          return;
        }
        if (Array.isArray(options)) super.postMessage(message, options);
        else super.postMessage(message, options);
      }
    };
  });
  await page.goto("/demo/analyze");
  const original = page.getByLabel("Original specification");
  const updated = page.getByLabel("Updated specification");
  const scenario = productScenarios[0];
  await original.setInputFiles({ name: "original.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(scenario.before)) });
  await updated.setInputFiles({ name: "invalid.json", mimeType: "application/json", buffer: Buffer.from("{broken") });
  await expect(page.getByText(/invalid|JSON|parse/i).first()).toBeVisible();
  await updated.setInputFiles({ name: "updated.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(scenario.after)) });
  const compare = page.getByRole("button", { name: "Compare specifications" });
  await expect(compare).toBeEnabled();
  await compare.click();
  await expect(page.locator("html")).toHaveAttribute("data-compare-intercepted", "true");
  await page.getByRole("button", { name: "Cancel analysis" }).click();
  await compare.click();
  await expect(page.getByRole("heading", { name: "Version comparison" })).toBeVisible();
  const workerUrl = workerUrls.at(-1);
  if (!workerUrl) throw new Error("Analysis worker URL was not observed.");
  const asset = await page.request.get(workerUrl);
  expect(asset.ok()).toBeTruthy();
  expect(asset.headers()["content-type"]).toMatch(/javascript/);
});
