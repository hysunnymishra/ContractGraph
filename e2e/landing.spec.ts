import { expect, test } from "@playwright/test";

test("simulates and resets a fictional field change", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Original contract")).toBeVisible();
  await page.getByRole("button", { name: "Simulate API change" }).click();
  await expect(page.getByText("Removed", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Payment Service/ })).toContainText("Direct");
  await expect(page.getByRole("button", { name: /Checkout Workflow/ })).toContainText("Potential");
  await expect(page.getByRole("button", { name: /Refund Workflow/ })).toContainText("Potential");
  await page.getByRole("button", { name: /Reporting Integration/ }).click();
  await expect(page.getByText("No field dependency connects", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Reset demonstration" }).click();
  await expect(page.getByText("Original contract")).toBeVisible();
  await expect(page.getByText("Removed", { exact: true })).toHaveCount(0);
});

test("mobile navigation exposes entry points without overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Product navigation" });
  await expect(nav.getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Analyze API changes" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Explore demo" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
