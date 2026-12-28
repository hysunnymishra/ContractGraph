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
  await expect(nav.getByRole("link", { name: "Sign in" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Sign up" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Analyze API changes" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Explore demo" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const path of ["/login", "/signup", "/dashboard", "/onboarding", "/forgot-password", "/reset-password", "/verify-email", "/auth/callback?code=old"]) {
  test("legacy account route redirects to the local analyzer: " + path, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/demo\/analyze$/);
    await expect(page.getByRole("heading", { name: "Analyze API changes" })).toBeVisible();
  });
}
