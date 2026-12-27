import { describe, expect, it } from "vitest";
import { cpus, totalmem, platform, arch } from "node:os";
import { performance } from "node:perf_hooks";
import { analyzeImpact } from "@/domain/dependencies/impact";
import { apiNodeId, type DependencyGraph } from "@/domain/dependencies/model";
import type { Comparison } from "@/domain/openapi/types";

describe("graph performance fixture", () => {
  it("traverses 1,000 nodes and 3,000 edges without enumerating paths", () => {
    const api = apiNodeId("perf");
    const ids = [api, ...Array.from({ length: 999 }, (_, i) => "service-" + i)];
    const graph: DependencyGraph = { nodes: ids.map((id, i) => ({ id, type: i ? "SERVICE" : "API", label: id, description: "", createdAt: "", updatedAt: "" })),
      edges: ids.flatMap((source, i) => [1, 2, 3].map((offset) => ({
        id: i + "-" + offset, source, target: ids[1 + ((i + offset - 1) % 999)], relationship: "PROVIDES_TO" as const,
        status: "CONFIRMED" as const, evidence: "", userConfirmed: true, createdAt: "", updatedAt: "",
      }))), positions: {} };
    const comparison: Comparison = { id: "perf", apiId: "perf", apiName: "Performance", fromId: "1", toId: "2", fromVersion: "1", toVersion: "2", createdAt: "",
      changes: [{ id: "c", category: "schema", severity: "High", compatibility: "BREAKING", location: "/", oldValue: null, newValue: null,
        explanation: "Fixture", ruleId: "schema.structure", path: "", method: "" }] };
    const start = performance.now();
    const impacts = analyzeImpact(graph, comparison);
    const elapsed = performance.now() - start;
    console.info("Graph benchmark", { nodes: graph.nodes.length, edges: graph.edges.length, milliseconds: Math.round(elapsed * 100) / 100,
      platform: platform(), arch: arch(), cpu: cpus()[0]?.model, memoryGiB: Math.round(totalmem() / 2 ** 30), node: process.version });
    expect(impacts).toHaveLength(999);
  });
});
