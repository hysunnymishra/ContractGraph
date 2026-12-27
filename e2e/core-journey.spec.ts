import { expect, test } from "@playwright/test";
import { unzipSync, strFromU8 } from "fflate";
import { readFile } from "node:fs/promises";
import { productScenarios } from "../tests/fixtures/product-reliability";

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`local analysis journey at ${viewport.width}px`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(viewport);
    await page.goto("/");
    await page.getByRole("link", { name: "Analyze API changes" }).first().click();
    if (process.env.CG_CAPTURE_CORE === "1") await page.screenshot({ path: `docs/screenshots/core-reliability/upload-${viewport.width}.png`, fullPage: true, style: "nextjs-portal { display: none }" });
    const scenario = productScenarios[0];
    await page.getByLabel("Original specification").setInputFiles({ name: "original.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(scenario.before)) });
    await page.getByLabel("Updated specification").setInputFiles({ name: "updated.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(scenario.after)) });
    await page.getByRole("button", { name: "Compare specifications" }).click();
    await expect(page.getByRole("heading", { name: "Version comparison" })).toBeVisible({ timeout: 60_000 });
    if (process.env.CG_CAPTURE_CORE === "1") await page.screenshot({ path: `docs/screenshots/core-reliability/summary-${viewport.width}.png`, fullPage: true, style: "nextjs-portal { display: none }" });
    await page.getByRole("button", { name: viewport.width < 650 ? "Changes" : "Breaking changes", exact: true }).click();
    await expect(page.getByText("An existing response property was removed.")).toBeVisible();
    await page.getByRole("button", { name: viewport.width < 650 ? "Impact" : "Affected dependencies", exact: true }).click();
    await page.getByRole("button", { name: "Add component" }).click();
    const node = page.getByRole("dialog", { name: "Add component" });
    await node.getByLabel("Name", { exact: true }).fill("Receipt Service");
    await node.getByRole("button", { name: "Save component" }).click();
    await page.getByRole("button", { name: "Register dependency" }).click();
    const edge = page.getByRole("dialog", { name: "Register dependency" });
    await edge.getByLabel("Source").selectOption({ label: "POST /payments · ENDPOINT" });
    await edge.getByLabel("Target").selectOption({ label: "Receipt Service · SERVICE" });
    await edge.getByLabel("Status").selectOption("CONFIRMED");
    await edge.getByLabel("Evidence description").fill("Receipt handler consumes payment responses.");
    await edge.getByRole("button", { name: "Save dependency" }).click();
    await expect(page.getByRole("button", { name: /Receipt Service/ })).toBeVisible();
    await page.getByRole("button", { name: viewport.width < 650 ? "Tests" : "Regression tests", exact: true }).click();
    await page.getByRole("button", { name: "Generate test plan" }).click();
    await page.getByRole("dialog", { name: "Generate test plan" }).getByRole("button", { name: "Generate plan" }).click();
    await page.getByRole("button", { name: "Export", exact: true }).click();
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download test package" }).click();
    const download = await downloading;
    const path = await download.path();
    if (!path) throw new Error("Download unavailable");
    const files = unzipSync(await readFile(path));
    expect(Object.keys(files)).toContain("scenario-001.test.ts");
    expect(strFromU8(files["scenario-001.test.ts"])).toContain("matches(");
    expect(strFromU8(files["fixture-001.json"])).not.toContain("candidatePresent");
    await page.reload();
    await expect(page.getByRole("button", { name: "Download test package" })).toBeVisible();
    await page.getByRole("button", { name: viewport.width < 650 ? "Impact" : "Affected dependencies", exact: true }).click();
    await expect(page.getByRole("button", { name: /Receipt Service/ })).toBeVisible();
    await page.getByRole("button", { name: /Receipt Service/ }).click();
    await page.getByText("Dependency evidence", { exact: true }).click();
    await expect(page.getByText("Receipt handler consumes payment responses.")).toBeVisible();
    if (process.env.CG_CAPTURE_CORE === "1") {
      await page.screenshot({ path: `docs/screenshots/core-reliability/impact-${viewport.width}.png`, fullPage: true, style: "nextjs-portal { display: none }" });
    }
  });
}
