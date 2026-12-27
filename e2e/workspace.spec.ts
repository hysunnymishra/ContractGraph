import { expect, test } from "@playwright/test";

test("navigate the workspace and add a local API", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Workspace overview" })).toBeVisible();
  await page.getByRole("link", { name: "API Registry", exact: true }).click();
  await page.getByRole("button", { name: "Add API" }).click();
  const dialog = page.getByRole("dialog", { name: "Add an API" });
  await dialog.getByLabel("API name").fill("Orders API");
  await dialog.getByLabel("Provider").fill("Acme");
  await dialog.getByLabel("Base URL").fill("https://example.com");
  await dialog.getByRole("button", { name: "Add API" }).click();
  await expect(page.getByText("Orders API", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Orders API", { exact: true })).toBeVisible();
});
