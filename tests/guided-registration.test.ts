import { expect, it } from "vitest";
import { applyGraphCommand, emptyGraph, type DependencyNode, type DependencyEdge } from "@/domain/dependencies/model";

const now = "2026-01-01T00:00:00Z";
const service: DependencyNode = { id: "service", type: "SERVICE", label: "Receipt Service", description: "", createdAt: now, updatedAt: now };
const workflow: DependencyNode = { ...service, id: "workflow", type: "WORKFLOW", label: "Receipt Review" };
const edge: DependencyEdge = { id: "edge", source: "service", target: "workflow", relationship: "FEEDS", status: "INFERRED",
  evidence: "", userConfirmed: false, createdAt: now, updatedAt: now };

it("rejects duplicate registrations without mutating the original graph", () => {
  const graph = applyGraphCommand(emptyGraph(), { type: "node", node: service });
  expect(() => applyGraphCommand(graph, { type: "registerConsumer", nodes: [workflow, { ...service, id: "duplicate" }], edges: [] })).toThrow(/already exists/);
  expect(graph.nodes).toEqual([service]);
});
it("applies a reviewed workflow relationship without mutating the previous graph", () => {
  const graph = applyGraphCommand(emptyGraph(), { type: "node", node: service });
  const next = applyGraphCommand(graph, { type: "registerConsumer", nodes: [workflow], edges: [edge] });
  expect(next.edges).toEqual([edge]);
  expect(graph.edges).toEqual([]);
  expect(() => applyGraphCommand(next, { type: "registerConsumer", nodes: [], edges: [{ ...edge, id: "duplicate" }] })).toThrow(/already exists/);
});
