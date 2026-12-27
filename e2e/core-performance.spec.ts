import { expect, test } from "@playwright/test";

test("measure local analysis responsiveness", async ({ page }) => {
  test.skip(process.env.CG_BENCHMARK_UI !== "1", "Opt-in synthetic browser benchmark");
  test.setTimeout(180_000);
  for (const size of [10, 50, 150]) {
    const samples: { elapsedMs: number; maxTimerDelayMs: number }[] = [];
    for (let run = 0; run < 3; run++) {
      await page.goto("/demo/analyze");
      const spec = (updated: boolean) => JSON.stringify({ openapi: "3.1.0", info: { title: "Synthetic inventory", version: updated ? "2" : "1" },
        paths: Object.fromEntries(Array.from({ length: size }, (_, i) => ["/items/" + i, { get: {
          responses: { "200": { description: "OK", content: { "application/json": { schema: { type: "object", properties: {
            id: { type: "string" }, ...(updated ? {} : { sku: { type: "string" } }),
          } } } } } },
        } }])) });
      for (const [label, updated] of [["Original specification", false], ["Updated specification", true]] as const)
        await page.getByLabel(label).setInputFiles({ name: label + ".json", mimeType: "application/json", buffer: Buffer.from(spec(updated)) });
      await page.evaluate(() => {
        const root = document.documentElement; root.dataset.maxLag = "0";
        let last = performance.now();
        root.dataset.timer = String(window.setInterval(() => {
          const now = performance.now(); root.dataset.maxLag = String(Math.max(Number(root.dataset.maxLag), now - last - 20)); last = now;
        }, 20));
      });
      const start = performance.now();
      await page.getByRole("button", { name: "Compare specifications" }).click();
      await expect(page.getByRole("heading", { name: "Version comparison" })).toBeVisible();
      const maxTimerDelayMs = await page.evaluate(() => {
        const root = document.documentElement; window.clearInterval(Number(root.dataset.timer)); return Number(root.dataset.maxLag);
      });
      samples.push({ elapsedMs: Math.round(performance.now() - start), maxTimerDelayMs: Math.round(maxTimerDelayMs) });
    }
    console.log("UI BENCH", size, JSON.stringify(samples));
  }
});
