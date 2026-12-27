import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";

async function capture(page: Page, name: string) {
  if (!process.env.CAPTURE_SCREENSHOTS) return;
  const directory = process.env.CG_SCREENSHOT_DIR || "docs/screenshots";
  await mkdir(directory, { recursive: true });
  await page.screenshot({ path: directory + "/" + name + ".png" });
}
async function storedRecords(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("contractgraph-intelligence");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const transaction = db.transaction(["versions", "comparisons", "dependencyGraph"], "readonly");
      return await Promise.all(["versions", "comparisons", "dependencyGraph"].map((name) => new Promise<unknown>((resolve, reject) => {
        const request = transaction.objectStore(name).getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      })));
    } finally { db.close(); }
  });
}

test("explore fictional payment impact and preview without saving", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/demo/dependencies");
  await page.getByText("Examples", { exact: true }).click();
  await page.getByRole("button", { name: "Load payment example" }).click();
  await expect(page.locator(".flow-node").filter({ hasText: "Payment Service" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Fit view", exact: true }).first().click();
  await expect(page.locator(".react-flow__node").filter({ hasText: "Refund Service" })).toBeInViewport();
  await page.waitForTimeout(400);
  await capture(page, "dependency-graph");
  const payment = page.locator(".react-flow__node").filter({ hasText: "Payment Service" });
  const refund = page.locator(".react-flow__node").filter({ hasText: "Refund Service" });
  const source = await payment.locator(".react-flow__handle.source").boundingBox();
  const target = await refund.locator(".react-flow__handle.target").boundingBox();
  if (!source || !target) throw new Error("Connection handles are unavailable.");
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 15 });
  await page.mouse.up();
  const dialog = page.getByRole("dialog", { name: "Register dependency" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Save dependency" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Undo relationship change" }).click();
  await expect(page.getByRole("button", { name: "Undo relationship change" })).toBeDisabled();

  await page.getByRole("button", { name: "Register dependency" }).click();
  await dialog.getByLabel("Source").selectOption({ label: "GET /payments/{id} · ENDPOINT" });
  await dialog.getByLabel("Track a specific contract field").check();
  await dialog.getByLabel("Contract version").selectOption({ label: "1.0.0" });
  await expect(dialog.getByRole("combobox", { name: "Contract field" })).toBeVisible();
  await capture(page, "field-registration");
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("link", { name: "Changes", exact: true }).click();
  await page.getByRole("link", { name: "Payment Processing API" }).click();
  await expect(page.getByRole("heading", { name: "Version comparison" })).toBeVisible();
  await page.getByRole("link", { name: "Analyze impact" }).click();
  await expect(page.getByRole("heading", { name: "Impact Explorer" })).toBeVisible();
  const finding = page.getByLabel("Schema finding");
  const findingId = await finding.locator("option").filter({ hasText: /existing response property was removed/i }).getAttribute("value");
  if (!findingId) throw new Error("Removed payment field finding is missing.");
  await finding.selectOption(findingId);
  await page.getByRole("button", { name: /Payment Service/ }).click();
  await expect(page.locator(".explorer-inspector").getByText("Payment Service", { exact: true })).toBeVisible();
  await expect(page.locator(".explorer-panel").getByText("Refund Service", { exact: true })).toHaveCount(0);
  await expect(page.locator(".explorer-panel").getByText("Unrelated Integration", { exact: true })).toHaveCount(0);
  await capture(page, "impact-explorer");
  await page.getByRole("button", { name: "Export preview" }).click();
  await expect(page.getByRole("dialog", { name: "Export preview" })).toBeVisible();
  await page.getByLabel("Format").selectOption("md");
  await page.getByRole("button", { name: "Close", exact: true }).click();

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileResult = page.getByRole("button", { name: /Payment Service/ });
  await mobileResult.click();
  const mobileDetails = page.getByRole("dialog", { name: "Impact details" });
  await expect(mobileDetails).toBeVisible();
  await expect(mobileDetails.getByRole("button", { name: "Close dialog" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(mobileDetails).toBeHidden();
  await expect(mobileResult).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.getByRole("link", { name: "Version comparison" }).click();
  await expect(page.getByRole("heading", { name: "Version comparison" })).toBeVisible();
  await page.getByRole("link", { name: "View API versions" }).click();
  await expect(page.getByRole("button", { name: "Preview impact" })).toBeVisible();
  const before = await storedRecords(page);
  await page.getByRole("button", { name: "Preview impact" }).click();
  await expect(page.getByRole("heading", { name: "Simulated impact" })).toBeVisible();
  expect(await storedRecords(page)).toEqual(before);
  await capture(page, "change-simulation");
  await page.getByRole("button", { name: "Close preview" }).click();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo/dependencies");
  await page.getByRole("button", { name: "Interactive graph", exact: true }).click();
  await page.locator(".flow-node").filter({ hasText: "Payment Service" }).click();
  await expect(page.getByRole("complementary", { name: "Graph details" })).toBeVisible();
  await capture(page, "mobile-graph");
  await page.getByRole("button", { name: "Close details" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Interactive graph", exact: true }).click();
  await expect(page.locator(".flow-node").filter({ hasText: "Payment Service" })).toBeVisible({ timeout: 30_000 });
});

test("migrates version 2 IndexedDB records without losing data", async ({ page }) => {
  await page.goto("/demo/settings");
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open("contractgraph-intelligence", 2);
      request.onupgradeneeded = () => {
        const db = request.result;
        for (const name of ["versions", "comparisons"]) db.createObjectStore(name, { keyPath: "id" }).createIndex("apiId", "apiId");
        db.createObjectStore("dependencyGraph").put({ nodes: [{ id: "legacy", type: "SERVICE", label: "Legacy", description: "", createdAt: "", updatedAt: "" }], edges: [], positions: {} }, "workspace");
      };
      request.onsuccess = () => { request.result.close(); resolve(); };
      request.onerror = () => reject(request.error);
    });
  });
  await page.goto("/demo/dependencies");
  await expect(page.locator(".flow-node").filter({ hasText: "Legacy" })).toBeVisible();
  const migrated = await page.evaluate(async () => await new Promise<{ version: number; criticality: string }>((resolve, reject) => {
    const request = indexedDB.open("contractgraph-intelligence");
    request.onsuccess = () => {
      const db = request.result;
      const read = db.transaction("dependencyGraph").objectStore("dependencyGraph").get("workspace");
      read.onsuccess = () => { resolve({ version: db.version, criticality: read.result.nodes[0].criticality }); db.close(); };
      read.onerror = () => reject(read.error);
    };
    request.onerror = () => reject(request.error);
  }));
  expect(migrated).toEqual({ version: 4, criticality: "UNSPECIFIED" });
});

test("persists manually dragged graph positions after refresh", async ({ page }) => {
  await page.goto("/demo/dependencies");
  await page.getByText("Examples", { exact: true }).click();
  await page.getByRole("button", { name: "Load payment example" }).click();
  const service = page.locator(".react-flow__node").filter({ hasText: "Payment Service" });
  await expect(service).toBeVisible();
  await page.getByRole("button", { name: "Fit view", exact: true }).first().click();
  const box = await service.boundingBox();
  if (!box) throw new Error("Service node is unavailable.");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 55, box.y + box.height / 2 + 35, { steps: 10 });
  await page.mouse.up();
  const readPosition = () => page.evaluate(async () => {
    return await new Promise<{ x: number; y: number } | undefined>((resolve, reject) => {
      const request = indexedDB.open("contractgraph-intelligence");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const read = db.transaction("dependencyGraph").objectStore("dependencyGraph").get("workspace");
        read.onsuccess = () => { resolve(read.result?.positions["payment-demo-service"]); db.close(); };
        read.onerror = () => reject(read.error);
      };
    });
  });
  await expect.poll(readPosition).toBeDefined();
  const saved = await readPosition();
  await page.reload();
  await expect(service).toBeVisible();
  expect(await readPosition()).toEqual(saved);
});
