import { describe, expect, it } from "vitest";
import { apiNodeId, applyGraphCommand, emptyGraph, endpointNodeId, validateEdge,
  type DependencyEdge, type DependencyGraph, type DependencyNode } from "@/domain/dependencies/model";
import { analyzeImpact } from "@/domain/dependencies/impact";
import type { Comparison } from "@/domain/openapi/types";

const now = "2026-01-01T00:00:00Z";
const api = apiNodeId("orders");
const endpoint = endpointNodeId("orders", "get", "/orders");
function node(id: string, type: DependencyNode["type"]): DependencyNode {
  return { id, type, label: id, description: "", createdAt: now, updatedAt: now };
}
function edge(id: string, source: string, target: string, status: DependencyEdge["status"] = "CONFIRMED"): DependencyEdge {
  return { id, source, target, status, relationship: "PROVIDES_TO", evidence: "Recorded dependency",
    userConfirmed: status === "CONFIRMED", createdAt: now, updatedAt: now };
}
function graph(): DependencyGraph {
  return { nodes: [node(api, "API"), node(endpoint, "ENDPOINT"), node("billing", "SERVICE"),
    node("analytics", "WORKFLOW"), node("ledger", "INTEGRATION")], edges: [], positions: {} };
}
const comparison: Comparison = {
  id: "comparison", apiId: "orders", apiName: "Orders", fromId: "v1", toId: "v2",
  fromVersion: "1", toVersion: "2", createdAt: now,
  changes: [{ id: "finding", category: "property", severity: "High", compatibility: "BREAKING",
    location: "/paths/~1orders/get", oldValue: "a", newValue: null, explanation: "Property removed",
    ruleId: "response.property.remove", path: "/orders", method: "get" }],
};
describe("dependency registration", () => {
  it("validates evidence, endpoints, target types and duplicate relationships", () => {
    const initial = graph();
    const confirmed = edge("a", endpoint, "billing");
    expect(validateEdge(initial, confirmed).status).toBe("CONFIRMED");
    expect(() => validateEdge(initial, { ...confirmed, evidence: "", userConfirmed: false })).toThrow();
    expect(validateEdge(initial, { ...confirmed, evidence: "", userConfirmed: true }).status).toBe("CONFIRMED");
    expect(() => validateEdge(initial, { ...confirmed, status: "INFERRED" })).toThrow();
    expect(() => validateEdge(initial, { ...confirmed, target: "missing" })).toThrow("Both dependency nodes");
    expect(() => validateEdge(initial, { ...confirmed, target: api })).toThrow("downstream target");
    expect(() => validateEdge(initial, edge("self", "billing", "billing"))).toThrow("itself");
    const saved = applyGraphCommand(initial, { type: "edge", edge: confirmed });
    expect(() => applyGraphCommand(saved, { type: "edge", edge: { ...confirmed, id: "b" } })).toThrow("already exists");
    expect(applyGraphCommand(saved, { type: "edge", edge: { ...confirmed, evidence: "Updated" } }).edges[0].evidence).toBe("Updated");
  });
  it("removes edges and retains node positions through a serializable snapshot", () => {
    let saved = applyGraphCommand(graph(), { type: "edge", edge: edge("a", api, "billing") });
    saved = applyGraphCommand(saved, { type: "position", id: "billing", position: { x: 20, y: 40 } });
    const restored = JSON.parse(JSON.stringify(saved)) as DependencyGraph;
    expect(restored.positions.billing).toEqual({ x: 20, y: 40 });
    expect(analyzeImpact(restored, comparison)).toHaveLength(1);
    const removed = applyGraphCommand(restored, { type: "removeEdge", id: "a" });
    expect(analyzeImpact(removed, comparison)).toEqual([]);
    expect(removed.nodes).toHaveLength(5);
  });
});
describe("impact traversal", () => {
  it("propagates inferred status through multiple levels and maps evidence to the finding", () => {
    const data = { ...graph(), edges: [edge("a", endpoint, "billing"), edge("b", "billing", "analytics", "INFERRED"),
      edge("c", "analytics", "ledger")] };
    const impacts = analyzeImpact(data, comparison);
    expect(impacts.find((item) => item.node.id === "billing")).toMatchObject({ status: "CONFIRMED", origin: endpoint, finding: comparison.changes[0] });
    expect(impacts.find((item) => item.node.id === "ledger")).toMatchObject({ status: "INFERRED", evidence: data.edges });
    expect(impacts.find((item) => item.node.id === "analytics")?.finding.severity).toBe("High");
  });
  it("terminates cycles and prefers a confirmed path when multiple routes reach a node", () => {
    const data = { ...graph(), edges: [edge("a", api, "analytics", "INFERRED"), edge("b", endpoint, "billing"),
      edge("c", "billing", "analytics"), edge("d", "analytics", "billing")] };
    const impacts = analyzeImpact(data, comparison);
    expect(impacts).toHaveLength(2);
    expect(impacts.find((item) => item.node.id === "analytics")).toMatchObject({ status: "CONFIRMED", evidence: [data.edges[1], data.edges[2]] });
  });
  it("ignores missing nodes and unrelated endpoints without inventing impact", () => {
    const data = { ...graph(), edges: [edge("a", endpoint, "missing"), edge("b", "missing", "billing")] };
    expect(analyzeImpact(data, comparison)).toEqual([]);
    expect(analyzeImpact(emptyGraph(), comparison)).toEqual([]);
    const unrelated = { ...comparison, changes: [{ ...comparison.changes[0], path: "/other" }] };
    expect(analyzeImpact({ ...graph(), edges: [edge("c", endpoint, "billing")] }, unrelated)).toEqual([]);
  });
  it("keeps inferred relationships inferred even with confirmed later edges", () => {
    const data = { ...graph(), edges: [edge("a", api, "ledger", "INFERRED"), edge("b", "ledger", "analytics")] };
    expect(analyzeImpact(data, comparison).map((item) => item.status)).toEqual(["INFERRED", "INFERRED"]);
  });
});
