import { test, expect } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import { unzipSync } from "fflate";
import { productScenarios } from "../tests/fixtures/product-reliability";

test("register a field consumer and workflow without partial writes", async ({ page }) => {
  test.setTimeout(120000);
  const dir = "docs/screenshots/phase-7-2";
  const shot = async (name: string) => {
    if (process.env.CG_CAPTURE_PHASE73 === "1") {
      const names: Record<string, string> = {
        "04-analyzer-invalid-replacement": "01-final-invalid-state",
        "06-human-readable-evidence": "02-consistent-removal-evidence",
        "10-populated-impact-explorer": "03-impact-summary",
        "11-connected-dependency-graph": "04-connected-graph",
        "15-mobile-connected-graph": "05-mobile-relationships",
        "14-mobile-impact": "06-mobile-impact-summary",
        "12-generated-regression-tests": "07-regression-package",
      };
      if (names[name]) {
        const directory = "docs/screenshots/phase-7-3";
        await mkdir(directory, { recursive: true });
        await page.screenshot({ path: directory + "/" + names[name] + ".png", fullPage: true });
      }
    }
    if (process.env.CG_CAPTURE_PHASE72 !== "1") return;
    await mkdir(dir, { recursive: true });
    await page.screenshot({ path: dir + "/" + name + ".png", fullPage: true });
  };
  await page.goto("/");
  await shot("01-desktop-landing");
  await page.setViewportSize({ width: 390, height: 844 }); await shot("02-mobile-landing");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("link", { name: "Analyze API changes" }).first().click();
  const scenario = productScenarios[0];
  for (const [label, spec] of [["Original specification", scenario.before], ["Updated specification", scenario.after]] as const)
    await page.getByLabel(label).setInputFiles({ name: label + ".json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(spec)) });
  await expect(page.getByText("Valid", { exact: true })).toHaveCount(2); await shot("03-analyzer-valid");
  await page.getByLabel("Updated specification").setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{broken") });
  await expect(page.locator(".upload-grid").getByRole("alert")).toContainText("Invalid specification");
  await expect(page.getByRole("button", { name: "Compare specifications" })).toBeDisabled(); await shot("04-analyzer-invalid-replacement");
  await page.getByLabel("Updated specification").setInputFiles({ name: "updated.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(scenario.after)) });
  await page.getByRole("button", { name: "Compare specifications" }).click();
  await expect(page.getByRole("heading", { name: "Version comparison" })).toBeVisible(); await shot("05-comparison-summary");
  await page.getByRole("button", { name: "Breaking changes", exact: true }).click();
  await page.getByText("An existing response property was removed.").click(); await shot("06-human-readable-evidence");
  await page.getByRole("button", { name: "Affected dependencies" }).click();
  await expect(page.getByRole("button", { name: "Register a consumer" })).toBeVisible(); await shot("07-unknown-impact");
  await page.getByRole("button", { name: "Register a consumer" }).click();
  let dialog = page.getByRole("dialog", { name: "Register a consumer" });
  await expect(dialog.getByText("Contract version · 1", { exact: false })).toBeVisible();
  await expect(dialog.getByText(/\/properties\/receipt/)).toBeVisible();
  await dialog.getByLabel("Consuming component").selectOption("new");
  await dialog.getByLabel("Service name").fill("Receipt Service");
  await dialog.getByLabel("I confirm the consumer uses this field").check(); await shot("08-register-consumer");
  await dialog.getByLabel("Downstream workflow (optional)").selectOption("new");
  await dialog.getByLabel("Workflow name").fill("Receipt Review"); await shot("09-register-workflow");
  await dialog.getByRole("button", { name: "Review relationships" }).click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Register a consumer" }).click();
  dialog = page.getByRole("dialog", { name: "Register a consumer" });
  await dialog.getByLabel("Consuming component").selectOption("new");
  await dialog.getByLabel("Service name").fill("Receipt Service");
  await dialog.getByLabel("Downstream workflow (optional)").selectOption("new");
  await dialog.getByLabel("Workflow name").fill("Receipt Review");
  await dialog.getByLabel("I confirm the consumer uses this field").check();
  await dialog.getByRole("button", { name: "Review relationships" }).click();
  await dialog.getByRole("button", { name: "Save relationships" }).click();
  await expect(page.getByRole("button", { name: /Receipt Service/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Receipt Review/ })).toBeVisible();
  await shot("10-populated-impact-explorer");
  await page.reload();
  await expect(page.getByRole("button", { name: /Receipt Review/ })).toBeVisible();
  await page.getByRole("button", { name: /Receipt Service/ }).click();
  await page.getByText("Dependency evidence", { exact: true }).click();
  await page.getByRole("link", { name: "Open graph editor" }).click();
  await expect(page.locator(".react-flow__node").filter({ hasText: "Receipt Service" })).toBeVisible();
  await page.getByRole("button", { name: "Fit view", exact: true }).first().click();
  await shot("11-connected-dependency-graph");
  await page.goBack();
  await page.getByRole("button", { name: "Regression tests", exact: true }).click();
  await page.getByRole("button", { name: "Generate test plan" }).click();
  await page.getByRole("dialog", { name: "Generate test plan" }).getByRole("button", { name: "Generate plan" }).click();
  await expect(page.getByRole("button", { name: "Download ZIP" })).toBeVisible(); await shot("12-generated-regression-tests");
  const download = page.waitForEvent("download"); await page.getByRole("button", { name: "Download ZIP" }).click();
  const path = await (await download).path(); if (!path) throw new Error("No ZIP");
  if (process.env.CG_EXPORT_DIR) await (await download).saveAs(process.env.CG_EXPORT_DIR + "/regression.zip");
  expect(Object.keys(unzipSync(await readFile(path)))).toContain("scenario-001.test.ts");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("navigation", { name: "Analysis navigation" }).getByRole("button", { name: "Summary", exact: true }).click();
  await shot("13-mobile-comparison");
  await page.getByRole("navigation", { name: "Analysis navigation" }).getByRole("button", { name: "Impact" }).click();
  await expect(page.getByRole("button", { name: /Receipt Service/ })).toBeVisible(); await shot("14-mobile-impact");
  await page.getByRole("link", { name: "Open graph editor" }).click();
  await expect(page.getByRole("button", { name: "Close details" })).toBeVisible();
  await page.getByRole("button", { name: "Close details" }).click();
  await page.getByRole("button", { name: "Relationship list", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Connected relationships" })).toBeVisible(); await shot("15-mobile-connected-graph");
});

test("rapid replacements cannot compare stale files", async ({ page }) => {
  await page.goto("/demo/analyze");
  const original = page.getByLabel("Original specification");
  const updated = page.getByLabel("Updated specification");
  const scenario = productScenarios[0];
  await original.setInputFiles({ name: "original.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(scenario.before)) });
  await updated.setInputFiles({ name: "old.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(scenario.after)) });
  await updated.setInputFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{broken") });
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByRole("button", { name: "Compare specifications" })).toBeDisabled();
  await updated.setInputFiles({ name: "final.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(scenario.after)) });
  await expect(page.getByText("Valid", { exact: true })).toHaveCount(2);
  await expect(page.locator(".upload-grid").getByRole("alert")).toHaveCount(0);
  await expect(page.getByText(/1 endpoint · 1 operation/).first()).toBeVisible();
  await updated.focus();
  await expect(updated).toBeFocused();
});

test("landing visualization remains usable at compact widths", async ({ page }) => {
  for (const width of [320, 375, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const overflow = await page.evaluate(() => [...document.querySelectorAll("body *")].filter(el => el.getBoundingClientRect().right > innerWidth + 1).slice(0, 8).map(el => el.className));
    expect(overflow, "Overflow at " + width).toEqual([]);
    await page.getByRole("button", { name: "Simulate API change" }).click();
    await page.getByRole("button", { name: /Payment Service/ }).click();
    await expect(page.getByRole("button", { name: "Reset demonstration" })).toBeVisible();
    await page.getByRole("button", { name: "Reset demonstration" }).click();
  }
});

test("rejects invalid formats and recovers after removal and swapping", async ({ page }) => {
  await page.goto("/demo/analyze");
  const original = page.getByLabel("Original specification");
  const updated = page.getByLabel("Updated specification");
  const valid = Buffer.from(JSON.stringify(productScenarios[0].before));
  await original.setInputFiles({ name: "valid.json", mimeType: "application/json", buffer: valid });
  for (const [name, buffer] of [
    ["bad.json", Buffer.from("{broken")],
    ["bad.yaml", Buffer.from("openapi: [unterminated")],
    ["old.json", Buffer.from('{"openapi":"2.0","info":{"title":"Old","version":"1"},"paths":{}}')],
    ["large.json", Buffer.alloc(5_000_001, 32)],
  ] as const) {
    await updated.setInputFiles({ name, mimeType: "application/octet-stream", buffer });
    await expect(page.locator(".upload-grid").getByRole("alert")).toBeVisible();
    await expect(page.getByRole("button", { name: "Compare specifications" })).toBeDisabled();
  }
  await updated.setInputFiles({ name: "recovered.json", mimeType: "application/json", buffer: valid });
  await page.getByRole("button", { name: "Swap specifications" }).click();
  await expect(page.getByText("Valid", { exact: true })).toHaveCount(2);
  await page.getByRole("button", { name: "Remove file" }).first().click();
  await expect(page.getByRole("button", { name: "Compare specifications" })).toBeDisabled();
});
