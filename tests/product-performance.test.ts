import { it } from "vitest";
import { parseSpecification } from "@/domain/openapi/import";
import { compareContracts } from "@/domain/openapi/compare";
import { analyzeImpact } from "@/domain/dependencies/impact";
import { emptyGraph } from "@/domain/dependencies/model";
import { generatePlan } from "@/domain/regression/planner";
import { exportPlan, safeArchive } from "@/domain/regression/export";
import type { Comparison, SpecVersion } from "@/domain/openapi/types";

it.skipIf(process.env.CG_BENCHMARK !== "1")("measures synthetic product workloads", async () => {
  for (const size of [10, 50, 150]) {
    function document(candidate: boolean) {
      return JSON.stringify({ openapi: "3.1.0", info: { title: "Synthetic inventory", version: candidate ? "2" : "1" },
        paths: Object.fromEntries(Array.from({ length: size }, (_, i) => ["/items/" + i, { get: {
          responses: { "200": { description: "OK", content: { "application/json": { schema: { type: "object",
            properties: { id: { type: "string" }, ...(candidate ? {} : { sku: { type: "string" } }) }, required: ["id", ...(candidate ? [] : ["sku"])] } } } } },
        } }])) });
    }
    const a = document(false), b = document(true);
    const measurements: Record<string, number[]> = {};
    async function measure<T>(name: string, work: () => T | Promise<T>) {
      const start = performance.now(); const result = await work();
      (measurements[name] ||= []).push(performance.now() - start); return result;
    }
    for (let run = 0; run < 3; run++) {
      const text = await measure("fileReadMs", () => new Blob([a]).text());
      const [before, after] = await measure("parsePairMs", () => [parseSpecification(text, "a.json"), parseSpecification(b, "b.json")]);
      const changes = await measure("compareMs", () => compareContracts(before.contract, after.contract));
      const comparison: Comparison = { id: "c", apiId: "api", apiName: "Synthetic", fromId: "a", toId: "b", fromVersion: "1", toVersion: "2", createdAt: "2026-01-01", changes };
      const version = (id: string, parsed: typeof before): SpecVersion => ({ id, apiId: "api", ...parsed, filename: id + ".json", hash: id, importedAt: "2026-01-01", validation: "Valid" });
      const graph = emptyGraph();
      await measure("impactMs", () => analyzeImpact(graph, comparison));
      const { plan } = await measure("generateMs", () => generatePlan({ comparison, original: version("a", before), proposed: version("b", after), graph,
        selected: changes.map(c => c.id), consumers: [], id: "p", createdAt: "2026-01-01" }));
      await measure("exportMs", () => safeArchive(exportPlan(plan).files));
    }
    console.log("BENCH", size, JSON.stringify(Object.fromEntries(Object.entries(measurements).map(([key, values]) => [key, values.map(n => +n.toFixed(2))]))));
  }
});
