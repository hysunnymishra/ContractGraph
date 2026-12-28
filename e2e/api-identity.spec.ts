import { test, expect } from "@playwright/test";
import { productScenarios } from "../tests/fixtures/product-reliability";

test("a subsequent comparison extends the selected API instead of creating another catalog identity", async ({ page }) => {
  test.setTimeout(90_000);
  const scenario = productScenarios[0];
  async function importPair() {
    await page.getByLabel("Original specification").setInputFiles({ name: "before.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(scenario.before)) });
    await page.getByLabel("Updated specification").setInputFiles({ name: "after.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(scenario.after)) });
    await page.getByRole("button", { name: "Compare specifications" }).click();
    await expect(page.getByRole("heading", { name: "Version comparison" })).toBeVisible({ timeout: 60_000 });
  }
  await page.goto("/demo/analyze");
  await importPair();
  await page.goto("/demo/analyze");
  const identity = page.getByLabel("API identity");
  await expect(identity.locator("option")).toHaveCount(2);
  await identity.selectOption({ index: 1 });
  await importPair();
  await page.goto("/demo/analyze");
  await expect(page.getByLabel("API identity").locator("option")).toHaveCount(2);
});
