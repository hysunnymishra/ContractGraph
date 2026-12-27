import { apiNodeId, endpointNodeId, type DependencyEdge, type DependencyGraph, type DependencyNode } from "./model";
import type { Change, Comparison } from "../openapi/types";

export type Impact = {
  node: DependencyNode; finding: Change; status: "CONFIRMED" | "INFERRED";
  origin: string; evidence: DependencyEdge[];
};

// Each node is visited once per certainty level. A confirmed route takes
// precedence over an inferred route, even when the inferred route is shorter.
export function analyzeImpact(graph: DependencyGraph, comparison: Comparison): Impact[] {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const outgoing = new Map<string, DependencyEdge[]>();
  for (const edge of [...graph.edges].sort((a, b) => a.id.localeCompare(b.id))) {
    if (!nodes.has(edge.source) || !nodes.has(edge.target)) continue;
    outgoing.set(edge.source, [...(outgoing.get(edge.source) || []), edge]);
  }
  const results: Impact[] = [];
  for (const finding of comparison.changes) {
    const origins = [apiNodeId(comparison.apiId)];
    if (finding.path) {
      if (finding.method) origins.push(endpointNodeId(comparison.apiId, finding.method, finding.path));
      else for (const node of graph.nodes) {
        if (node.type === "ENDPOINT" && node.apiId === comparison.apiId && node.path === finding.path) origins.push(node.id);
      }
    }
    type Route = { id: string; origin: string; status: "CONFIRMED" | "INFERRED"; evidence: DependencyEdge[] };
    const queue: Route[] = origins.filter((id) => nodes.has(id)).map((id) => ({ id, origin: id, status: "CONFIRMED", evidence: [] }));
    const visited = new Set<string>();
    const reached = new Map<string, Route>();
    for (let index = 0; index < queue.length; index++) {
      const route = queue[index];
      const key = route.id + "|" + route.status;
      if (visited.has(key)) continue;
      visited.add(key);
      if (route.evidence.length) {
        const previous = reached.get(route.id);
        if (!previous || (previous.status === "INFERRED" && route.status === "CONFIRMED")) reached.set(route.id, route);
      }
      for (const edge of outgoing.get(route.id) || []) {
        const status = route.status === "INFERRED" || edge.status === "INFERRED" ? "INFERRED" : "CONFIRMED";
        if (!visited.has(edge.target + "|" + status))
          queue.push({ id: edge.target, origin: route.origin, status, evidence: [...route.evidence, edge] });
      }
    }
    for (const route of reached.values()) {
      const node = nodes.get(route.id);
      if (node && ["SERVICE", "INTEGRATION", "WORKFLOW"].includes(node.type))
        results.push({ node, finding, status: route.status, origin: route.origin, evidence: route.evidence });
    }
  }
  return results;
}
