import { expect, test } from "@playwright/test";

test("sidebar preference survives navigation and reload", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(page.locator(".app-shell")).toHaveClass(/sidebar-collapsed/);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Dependencies" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  await page.getByRole("button", { name: "Expand sidebar" }).click();
  await expect(page.locator(".app-shell")).not.toHaveClass(/sidebar-collapsed/);
});

test("graph viewport, inspector, fullscreen and keyboard controls", async ({ page }) => {
  await page.goto("/demo/dependencies");
  await page.getByText("Examples", { exact: true }).click();
  await page.getByRole("button", { name: "Load payment example" }).click();
  const canvas = page.locator(".graph-canvas");
  await expect(canvas.locator(".flow-node").filter({ hasText: "Payment Service" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Graph details" })).toHaveCount(0);
  await page.getByLabel("Find component").fill("Payment Service");
  await page.getByLabel("Center matching component").selectOption("payment-demo-service");
  const inspector = page.getByRole("complementary", { name: "Graph details" });
  await expect(inspector.getByRole("heading", { name: "Payment Service" })).toBeVisible();
  await expect(canvas.locator(".react-flow__node.selected")).toBeInViewport();
  await inspector.getByRole("button", { name: "Close details" }).click();
  await expect(inspector).toHaveCount(0);
  await page.getByRole("button", { name: "Fullscreen", exact: true }).click();
  await expect(page.locator(".graph-stage")).toHaveClass(/graph-fullscreen/);
  await page.keyboard.press("Escape");
  await expect(page.locator(".graph-stage")).not.toHaveClass(/graph-fullscreen/);
  await expect(page.getByRole("button", { name: "Fullscreen", exact: true })).toBeFocused();
  await page.reload();
  await expect(canvas.locator(".flow-node").filter({ hasText: "Payment Service" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Register dependency" })).toBeEnabled();
});

for (const viewport of [
  { width: 1440, height: 900 }, { width: 1366, height: 768 }, { width: 1280, height: 800 },
  { width: 1024, height: 768 }, { width: 768, height: 1024 }, { width: 390, height: 844 },
]) {
  test("workspace fits " + viewport.width + " × " + viewport.height, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const route of ["/demo", "/demo/apis", "/demo/changes", "/demo/dependencies", "/demo/settings"]) {
      await page.goto(route);
      await expect(page.locator("[data-workspace-ready=true]")).toBeVisible();
      const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
      expect(fits, route + " should not overflow the page").toBe(true);
    }
    if (viewport.width <= 900) {
      await page.getByRole("button", { name: "Open navigation" }).click();
      await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Dependencies" }).click();
      await expect(page.getByRole("heading", { name: "Dependencies" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Fullscreen", exact: true })).toBeVisible();
    }
  });
}

test("impact path opens a highlighted graph", async ({ page }) => {
  await page.goto("/demo/dependencies");
  await page.getByText("Examples", { exact: true }).click();
  await page.getByRole("button", { name: "Load payment example" }).click();
  await expect(page.locator(".flow-node").filter({ hasText: "Payment Service" })).toBeVisible();
  await page.getByRole("link", { name: "Changes", exact: true }).click();
  await page.getByRole("link", { name: "Payment Processing API" }).click();
  await page.getByRole("link", { name: "Analyze impact" }).click();
  const finding = page.getByLabel("Schema finding");
  const id = await finding.locator("option").filter({ hasText: /existing response property was removed/i }).getAttribute("value");
  if (!id) throw new Error("Missing removed field finding.");
  await finding.selectOption(id);
  await page.getByRole("button", { name: /Payment Service/ }).click();
  await page.getByRole("link", { name: "Highlight graph path" }).click();
  await expect(page.getByRole("complementary", { name: "Graph details" }).getByRole("heading", { name: "Payment Service" })).toBeVisible();
  await expect.poll(async () => page.locator(".react-flow__node").evaluateAll((nodes) =>
    nodes.some((node) => getComputedStyle(node).opacity === "0.3"))).toBe(true);
});

test("workspace reflows at an effective 200% desktop width", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 450 });
  await page.goto("/demo/dependencies");
  await expect(page.getByRole("button", { name: "Open navigation" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Fit view", exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Fullscreen", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
