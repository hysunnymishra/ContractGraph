import { chromium } from "@playwright/test";
import { performance } from "node:perf_hooks";
import { cpus, totalmem, platform, arch } from "node:os";

const base = process.env.BASE_URL || "http://127.0.0.1:3100";
const browser = await chromium.launch({ headless: true });
const results = [];
try {
  for (const size of [50, 100, 250, 500, 1000]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto(base + "/settings");
    await page.evaluate(async (count) => {
      localStorage.setItem("contractgraph.catalog.v1", JSON.stringify({ apis: [], activity: [], demonstration: false }));
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open("contractgraph-intelligence", 3);
        request.onupgradeneeded = () => {
          for (const name of ["versions", "comparisons"]) request.result.createObjectStore(name, { keyPath: "id" }).createIndex("apiId", "apiId");
          request.result.createObjectStore("dependencyGraph");
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const nodes = Array.from({ length: count }, (_, i) => ({
        id: i === 0 ? "api:bench" : "bench-" + i, type: i === 0 ? "API" : "SERVICE",
        label: i === 0 ? "Benchmark API" : "Benchmark Service " + String(i).padStart(4, "0"),
        description: "Synthetic benchmark", createdAt: "", updatedAt: "",
      }));
      const edges = nodes.flatMap((node, i) => [1, 2, 3].map((offset) => ({
        id: "edge-" + i + "-" + offset, source: node.id, target: nodes[1 + ((i + offset - 1) % (count - 1))].id,
        relationship: "PROVIDES_TO", status: offset === 3 ? "INFERRED" : "CONFIRMED",
        evidence: "Synthetic", userConfirmed: offset !== 3, createdAt: "", updatedAt: "",
      })));
      const positions = Object.fromEntries(nodes.map((node, i) => [node.id, { x: (i % 12) * 270, y: Math.floor(i / 12) * 110 }]));
      await new Promise((resolve, reject) => {
        const transaction = db.transaction("dependencyGraph", "readwrite");
        transaction.objectStore("dependencyGraph").put({ nodes, edges, positions }, "workspace");
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
      });
      db.close();
    }, size);
    let start = performance.now();
    await page.goto(base + "/dependencies");
    const initialCount = size > 250 ? 120 : size;
    await page.waitForFunction((count) => document.querySelectorAll(".react-flow__node").length >= count, initialCount);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const render = performance.now() - start;
    await page.waitForFunction(() => document.querySelector(".react-flow__viewport")?.getAttribute("style")?.includes("transform"));
    await page.getByRole("button", { name: "Fit view", exact: true }).first().click();
    const interactive = performance.now() - start;
    let fullRender = render;
    if (size > 250) {
      start = performance.now();
      await page.getByRole("button", { name: "Show all components" }).click();
      await page.waitForFunction((count) => document.querySelectorAll(".react-flow__node").length >= count, size);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      fullRender = performance.now() - start;
    }
    start = performance.now();
    await page.getByLabel("Find component").fill("Benchmark Service " + String(size - 1).padStart(4, "0"));
    await page.getByLabel("Center matching component").selectOption("bench-" + (size - 1));
    await page.getByRole("complementary", { name: "Graph details" }).waitFor();
    const search = performance.now() - start;
    await page.getByRole("button", { name: "Close details" }).click();
    start = performance.now();
    await page.locator(".react-flow__node").filter({ hasText: "Benchmark Service " + String(size - 1).padStart(4, "0") }).click();
    await page.getByRole("complementary", { name: "Graph details" }).waitFor();
    const selection = performance.now() - start;
    await page.getByRole("button", { name: "Close details" }).click();
    start = performance.now();
    await page.goto(base + "/dependencies?highlight=edge-0-1&node=bench-1");
    await page.waitForFunction((count) => document.querySelectorAll(".react-flow__node").length >= count, initialCount);
    await page.waitForFunction(() => Array.from(document.querySelectorAll(".react-flow__node")).some((node) => getComputedStyle(node).opacity === "0.3"));
    const highlight = performance.now() - start;
    page.once("dialog", (dialog) => void dialog.accept());
    start = performance.now();
    await page.getByRole("button", { name: "Auto layout" }).click();
    await page.waitForFunction(async () => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open("contractgraph-intelligence");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const changed = await new Promise((resolve) => {
        const request = db.transaction("dependencyGraph").objectStore("dependencyGraph").get("workspace");
        request.onsuccess = () => resolve(request.result?.positions?.["bench-1"]?.x !== 270);
      });
      db.close();
      return changed;
    });
    const layout = performance.now() - start;
    results.push({ nodes: size, edges: size * 3, initialNodes: initialCount, renderMs: Math.round(render), interactiveMs: Math.round(interactive),
      showAllMs: Math.round(fullRender),
      searchMs: Math.round(search), selectionMs: Math.round(selection), highlightMs: Math.round(highlight),
      layoutMs: Math.round(layout), consoleErrors: errors.length });
    await context.close();
  }
  console.log(JSON.stringify({ environment: { platform: platform(), arch: arch(), cpu: cpus()[0]?.model,
    memoryGiB: Math.round(totalmem() / 2 ** 30), node: process.version, browser: browser.version(), viewport: "1440x900", mode: "production server required" }, results }, null, 2));
} finally { await browser.close(); }
