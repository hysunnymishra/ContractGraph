import { apiNodeId, endpointNodeId, type ContractLocation, type DependencyEdge, type DependencyGraph, type DependencyNode } from "./model";
import type { Change, Comparison } from "../openapi/types";

export type Impact = {
  node: DependencyNode; finding: Change; status: "CONFIRMED" | "INFERRED";
  origin: string; evidence: DependencyEdge[];
  direct: boolean; precision: "FIELD" | "BROAD"; alternatives: DependencyEdge[][];
};

export function matchesLocation(location: ContractLocation, finding: Change, comparison: Comparison): boolean {
  if (location.apiId !== comparison.apiId || ![comparison.fromId, comparison.toId].includes(location.versionId) ||
    location.path !== finding.path || location.method.toLowerCase() !== finding.method.toLowerCase()) return false;
  const prefix = "/paths/" + location.path.replace(/~/g, "~0").replace(/\//g, "~1") + "/" + location.method.toLowerCase() + "/";
  if (!location.pointer.startsWith(prefix)) return false;
  const part = location.pointer.slice(prefix.length);
  if (location.direction === "response") {
    if (!location.status || !part.startsWith("responses/" + location.status + "/")) return false;
  } else if (part.startsWith("responses/")) return false;
  if (location.media && !part.includes("/content/" + location.media.replace(/~/g, "~0").replace(/\//g, "~1") + "/")) return false;
  // Findings may identify a property, its constraint, or an enclosing schema.
  return finding.location === location.pointer || finding.location.startsWith(location.pointer + "/") ||
    location.pointer.startsWith(finding.location + "/");
}

type Step = { id: string; origin: string; status: "CONFIRMED" | "INFERRED"; precision: "FIELD" | "BROAD"; parent?: Step; edge?: DependencyEdge; depth: number };
function pathOf(step: Step): DependencyEdge[] {
  const path: DependencyEdge[] = [];
  for (let current: Step | undefined = step; current?.edge; current = current.parent) path.push(current.edge);
  return path.reverse();
}
function rank(step: Step) {
  return (step.precision === "FIELD" ? 0 : 4) + (step.status === "CONFIRMED" ? 0 : 2) + (step.depth === 1 ? 0 : 1);
}

// Edges point from an upstream producer to its downstream consumer. Expand each
// node/certainty/precision state once. Retain at most one alternative per entity.
export function analyzeImpact(graph: DependencyGraph, comparison: Comparison): Impact[] {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const outgoing = new Map<string, DependencyEdge[]>();
  for (const edge of [...graph.edges].sort((a, b) => a.id.localeCompare(b.id))) {
    if (!nodes.has(edge.source) || !nodes.has(edge.target)) continue;
    const list = outgoing.get(edge.source) || [];
    list.push(edge); outgoing.set(edge.source, list);
  }
  const results: Impact[] = [];
  for (const finding of comparison.changes) {
    const origins = new Set([apiNodeId(comparison.apiId)]);
    if (finding.path && finding.method) origins.add(endpointNodeId(comparison.apiId, finding.method, finding.path));
    else if (finding.path) for (const node of graph.nodes)
      if (node.type === "ENDPOINT" && node.apiId === comparison.apiId && node.path === finding.path) origins.add(node.id);
    const queue: Step[] = [];
    const visited = new Set<string>();
    const reached = new Map<string, Step[]>();
    for (const origin of origins) if (nodes.has(origin)) queue.push({ id: origin, origin, status: "CONFIRMED", precision: "BROAD", depth: 0 });
    for (let index = 0; index < queue.length; index++) {
      const step = queue[index];
      const key = step.id + "|" + step.status + "|" + step.precision;
      if (visited.has(key)) continue;
      visited.add(key);
      for (const edge of outgoing.get(step.id) || []) {
        if (edge.location && (step.depth !== 0 || !matchesLocation(edge.location, finding, comparison))) continue;
        // Never follow an edge back to an ancestor.
        let ancestor: Step | undefined = step;
        while (ancestor && ancestor.id !== edge.target) ancestor = ancestor.parent;
        if (ancestor) continue;
        const next: Step = { id: edge.target, origin: step.origin, parent: step, edge, depth: step.depth + 1,
          status: step.status === "INFERRED" || edge.status === "INFERRED" ? "INFERRED" : "CONFIRMED",
          precision: step.depth === 0 && edge.location ? "FIELD" : step.precision };
        const candidates = reached.get(next.id) || [];
        if (candidates.length < 4) candidates.push(next);
        else if (rank(next) < Math.max(...candidates.map(rank))) {
          candidates.sort((a, b) => rank(a) - rank(b)); candidates[3] = next;
        }
        reached.set(next.id, candidates);
        if (!visited.has(next.id + "|" + next.status + "|" + next.precision)) queue.push(next);
      }
    }
    for (const [id, candidates] of reached) {
      const node = nodes.get(id);
      if (!node || !["SERVICE", "INTEGRATION", "WORKFLOW"].includes(node.type)) continue;
      candidates.sort((a, b) => rank(a) - rank(b) || a.depth - b.depth);
      const best = candidates[0];
      const evidence = pathOf(best);
      const alternatives = candidates.slice(1).map(pathOf).filter((path) =>
        path.map((edge) => edge.id).join("|") !== evidence.map((edge) => edge.id).join("|")).slice(0, 1);
      results.push({ node, finding, status: best.status, origin: best.origin, evidence,
        direct: best.depth === 1, precision: best.precision, alternatives });
    }
  }
  return results;
}
