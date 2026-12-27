import type { DependencyGraph, Position } from "./model";

// Breadth-first layers from upstream APIs. Disconnected and cyclic nodes share
// a final layer. Existing positions remain pinned unless explicitly requested.
export function layoutGraph(graph: DependencyGraph, reset = false): Record<string, Position> {
  const ids = new Set(graph.nodes.map((node) => node.id));
  const outgoing = new Map<string, string[]>();
  for (const edge of graph.edges) {
    if (!ids.has(edge.source) || !ids.has(edge.target)) continue;
    const list = outgoing.get(edge.source) || [];
    list.push(edge.target); outgoing.set(edge.source, list);
  }
  const depth = new Map<string, number>();
  const queue = graph.nodes.filter((node) => node.type === "API" || node.type === "ENDPOINT").map((node) => node.id).sort();
  for (const id of queue) depth.set(id, 0);
  for (let i = 0; i < queue.length; i++) for (const target of outgoing.get(queue[i]) || []) {
    if (!depth.has(target)) { depth.set(target, (depth.get(queue[i]) || 0) + 1); queue.push(target); }
  }
  const last = Math.max(0, ...depth.values()) + 1;
  const rows = new Map<number, number>();
  const positions: Record<string, Position> = {};
  for (const node of [...graph.nodes].sort((a, b) => a.id.localeCompare(b.id))) {
    const level = depth.get(node.id) ?? last;
    const row = rows.get(level) || 0;
    rows.set(level, row + 1);
    positions[node.id] = !reset && graph.positions[node.id] ? graph.positions[node.id] : { x: level * 280, y: row * 110 };
  }
  return positions;
}
