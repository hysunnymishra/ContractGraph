import { expect, test } from "@playwright/test";
import { customerSamples } from "../src/data/customer-samples";

test("import two specifications and inspect comparison evidence", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/demo/apis");
  await page.getByRole("button", { name: "Add API", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Add an API" });
  await dialog.getByLabel("API name").fill("Customer integration");
  await dialog.getByLabel("Provider").fill("Example");
  await dialog.getByLabel("Base URL").fill("https://example.com");
  await dialog.getByRole("button", { name: "Add API", exact: true }).click();
  await expect(dialog).toBeHidden();
  const apiPath = await page.getByRole("link", { name: "Customer integration" }).getAttribute("href");
  if (!apiPath) throw new Error("Registered API link has no destination.");
  await page.goto(apiPath);
  await expect(page.getByRole("heading", { name: "Customer integration" })).toBeVisible();
  const upload = page.getByLabel("Import specification");
  await expect(upload).toBeEnabled();
  await upload.setInputFiles({ name: "invalid.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(page.getByText("Only OpenAPI 3.0.x and 3.1.x are supported.")).toBeVisible({ timeout: 45_000 });
  for (const [index, sample] of customerSamples.entries()) {
    await expect(upload).toBeEnabled();
    await upload.setInputFiles({ name: sample.filename, mimeType: "application/json", buffer: Buffer.from(sample.text) });
    await expect(page.getByText("Imported " + (index + 1) + ".0.0 successfully.")).toBeVisible({ timeout: 15_000 });
  }
  await expect(upload).toBeEnabled();
  await upload.setInputFiles({ name: "invalid.yaml", mimeType: "application/yaml", buffer: Buffer.from("openapi: [") });
  await expect(page.getByText("Choose a valid JSON or YAML specification file.")).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(3);
  await page.getByRole("button", { name: "Compare versions", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Version comparison", exact: true })).toBeVisible();
  await page.getByText("An existing response property was removed.").click();
  await page.locator(".change-evidence").filter({ hasText: "An existing response property was removed." })
    .getByText("Technical details", { exact: true }).click();
  await expect(page.getByText("response.property.remove")).toBeVisible();
  await page.getByLabel("Filter by compatibility").selectOption("REVIEW_REQUIRED");
  await expect(page.getByText("The schema constraint changed. Review its effect on existing clients.")).toBeVisible();
  await page.getByRole("link", { name: "Change history" }).click();
  await expect(page.getByRole("link", { name: "Customer integration" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: "Customer integration" })).toBeVisible();
  await page.getByRole("link", { name: "Customer integration" }).click();
  await expect(page).toHaveURL(/\/changes\/[^/]+$/);
  await expect(page.getByRole("heading", { name: "Version comparison", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Version comparison", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "View API versions" }).click();
  await expect(page.getByLabel("Import specification")).toBeEnabled();
  await page.getByLabel("Import specification").setInputFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{") });
  await expect(page.getByText("Choose a valid JSON or YAML specification file.")).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(3);
  await page.getByRole("link", { name: "Changes", exact: true }).click();
  await page.getByRole("link", { name: "Customer integration" }).click();
  await expect(page.getByRole("heading", { name: "Version comparison", exact: true })).toBeVisible();
});

test("load the labelled example and compare its versions", async ({ page }) => {
  await page.goto("/demo/apis");
  await page.getByRole("button", { name: "Load example API" }).click();
  await page.getByRole("link", { name: "Example Customer API" }).click();
  await expect(page.getByText("Demo API")).toBeVisible();
  await page.getByRole("button", { name: "Compare versions", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Version comparison", exact: true })).toBeVisible();
  await expect(page.getByText("Change evidence")).toBeVisible();
});
