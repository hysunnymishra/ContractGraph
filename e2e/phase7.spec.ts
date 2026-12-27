import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { productScenarios } from "../tests/fixtures/product-reliability";
import { stringify } from "yaml";

test("guided file controls and local privacy", async ({ page }) => {
  const external: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("requestfailed", request => {
    const failure = request.failure()?.errorText || "Request failed";
    // Next.js can cancel same-origin navigation and prefetch requests on navigation.
    if (failure === "net::ERR_ABORTED" && request.url().startsWith("http://127.0.0.1:3100/") &&
      (request.isNavigationRequest() || new URL(request.url()).searchParams.has("_rsc") ||
        new URL(request.url()).pathname.startsWith("/_next/static/chunks/"))) return;
    errors.push(failure + " " + request.url());
  });
  page.on("request", request => {
    if (!request.url().startsWith("http://127.0.0.1:3100/") && !request.url().startsWith("blob:")) external.push(request.url());
  });
  await page.goto("/demo/analyze");
  const a = page.getByLabel("Original specification");
  const b = page.getByLabel("Updated specification");
  const scenario = productScenarios[0];
  await a.setInputFiles({ name: "original.yaml", mimeType: "application/yaml", buffer: Buffer.from(stringify(scenario.before)) });
  await b.setInputFiles({ name: "updated.yaml", mimeType: "application/yaml", buffer: Buffer.from(stringify(scenario.after)) });
  await page.getByRole("button", { name: "Swap specifications" }).click();
  await expect(page.getByText("updated.yaml")).toBeVisible();
  await page.getByRole("button", { name: "Swap specifications" }).click();
  await page.getByRole("button", { name: "Remove file" }).first().click();
  await expect(page.getByRole("button", { name: "Compare specifications" })).toBeDisabled();
  await a.setInputFiles({ name: "original.yaml", mimeType: "application/yaml", buffer: Buffer.from(stringify(scenario.before)) });
  await page.getByRole("button", { name: "Compare specifications" }).click();
  await expect(page.getByRole("heading", { name: "Version comparison" })).toBeVisible();
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test("capture production experience", async ({ page }) => {
  test.skip(process.env.CG_CAPTURE_PHASE7 !== "1", "Opt-in screenshot capture");
  const dir = "docs/screenshots/phase-7-1";
  await mkdir(dir, { recursive: true });
  const shot = (name: string) => page.screenshot({ path: dir + "/" + name + ".png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/"); await shot("01-landing-desktop");
  await page.setViewportSize({ width: 390, height: 844 }); await shot("02-landing-mobile");
  await page.goto("/demo/analyze"); await shot("11-mobile-analyzer");
  await page.setViewportSize({ width: 1440, height: 900 }); await shot("03-analyzer-empty");
  const scenario = productScenarios[0];
  for (const [label, spec] of [["Original specification", scenario.before], ["Updated specification", scenario.after]] as const)
    await page.getByLabel(label).setInputFiles({ name: label + ".json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(spec)) });
  await expect(page.getByText("Validated", { exact: true })).toHaveCount(2);
  await shot("04-analyzer-metadata");
  await page.getByLabel("Updated specification").setInputFiles({ name: "bad.txt", mimeType: "text/plain", buffer: Buffer.from("invalid") });
  await shot("05-validation-errors");
  await page.getByRole("button", { name: "Compare specifications" }).click();
  await expect(page.getByRole("heading", { name: "Version comparison" })).toBeVisible();
  await shot("06-comparison-results");
  await page.getByRole("button", { name: "Breaking changes", exact: true }).click();
  await page.getByText("An existing response property was removed.").click();
  await shot("07-breaking-change-evidence");
  await page.getByRole("button", { name: "Impact" }).click();
  await expect(page.getByRole("heading", { name: "Impact Explorer" })).toBeVisible(); await shot("08-impact-analysis");
  await page.getByRole("link", { name: "Open graph editor" }).click();
  await expect(page.getByRole("heading", { name: "Dependencies", exact: true })).toBeVisible();
  await shot("09-dependency-graph");
  await page.goBack();
  await page.getByRole("button", { name: "Regression tests", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Regression tests" })).toBeVisible(); await shot("10-regression-tests");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Summary", exact: true }).click(); await shot("12-mobile-results");
  await page.getByRole("button", { name: "Impact" }).click();
  await expect(page.getByRole("heading", { name: "Impact Explorer" })).toBeVisible(); await shot("13-mobile-dependency");
});

test("analyzer reflows and file controls are keyboard accessible", async ({ page }) => {
  for (const width of [375, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/demo/analyze");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    await page.getByLabel("Original specification").focus();
    await expect(page.getByLabel("Original specification")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Updated specification")).toBeFocused();
  }
});
