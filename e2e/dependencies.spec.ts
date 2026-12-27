import { expect, test } from "@playwright/test";

test("register a component and dependency and reload the graph", async ({ page }) => {
  await page.goto("/dependencies");
  await page.getByRole("button", { name: "Add component" }).click();
  const component = page.getByRole("dialog", { name: "Add component" });
  await component.getByLabel("Name", { exact: true }).fill("Invoice Service");
  await component.getByRole("button", { name: "Save component" }).click();
  await page.getByRole("button", { name: "Register dependency" }).click();
  const dependency = page.getByRole("dialog", { name: "Register dependency" });
  await dependency.getByLabel("Source").selectOption("api:stripe");
  await dependency.getByLabel("Target").selectOption({ label: "Invoice Service · SERVICE" });
  await dependency.getByLabel("Status").selectOption("CONFIRMED");
  await dependency.getByLabel("Evidence description").fill("Invoice processing uses payment records.");
  await dependency.getByRole("button", { name: "Save dependency" }).click();
  await page.reload();
  await page.locator(".flow-node").filter({ hasText: "Invoice Service" }).click();
  await expect(page.getByRole("heading", { name: "Invoice Service" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Payments API · CONFIRMED/ })).toBeVisible();
});

test("analyze the fictional comparison and inspect evidence", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/dependencies");
  await page.getByRole("button", { name: "Load fictional example" }).click();
  await expect(page.locator(".flow-node").filter({ hasText: "Billing Service" })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("link", { name: "Changes", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Version comparisons" })).toBeVisible();
  await page.getByRole("link", { name: "Orders API", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Version comparison" })).toBeVisible();
  await page.getByRole("link", { name: "Analyze impact" }).click();
  await expect(page.getByRole("heading", { name: "Dependency impact" })).toBeVisible();
  await expect(page.getByText("Confirmed dependency affected", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Potential downstream impact", { exact: false }).first()).toBeVisible();
  await page.getByText("Dependency evidence", { exact: true }).first().click();
  await expect(page.getByText("Fictional example: billing consumes order totals.").first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Dependency impact" })).toBeVisible();
});
