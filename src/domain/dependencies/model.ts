import { z } from "zod";

export const nodeTypes = ["API", "ENDPOINT", "SERVICE", "INTEGRATION", "WORKFLOW"] as const;
export const statuses = ["CONFIRMED", "INFERRED"] as const;
export const relationships = ["PROVIDES_TO", "FEEDS", "SUPPORTS"] as const;
export type NodeType = typeof nodeTypes[number];
export type DependencyStatus = typeof statuses[number];
export type Relationship = typeof relationships[number];
export type Position = { x: number; y: number };

export type DependencyNode = {
  id: string; type: NodeType; label: string; description: string;
  apiId?: string; path?: string; method?: string; demonstration?: boolean;
  createdAt: string; updatedAt: string;
};
export type DependencyEdge = {
  id: string; source: string; target: string; relationship: Relationship;
  status: DependencyStatus; evidence: string; userConfirmed: boolean;
  confidence?: "LOW" | "MEDIUM" | "HIGH";
  createdAt: string; updatedAt: string; demonstration?: boolean;
};
export type DependencyGraph = {
  nodes: DependencyNode[]; edges: DependencyEdge[]; positions: Record<string, Position>;
};
export const emptyGraph = (): DependencyGraph => ({ nodes: [], edges: [], positions: {} });
export const apiNodeId = (apiId: string) => "api:" + encodeURIComponent(apiId);
export const endpointNodeId = (apiId: string, method: string, path: string) =>
  "endpoint:" + [apiId, method.toLowerCase(), path].map(encodeURIComponent).join(":");

export const nodeInput = z.object({
  type: z.enum(["SERVICE", "INTEGRATION", "WORKFLOW"]),
  label: z.string().trim().min(1, "Enter a name").max(100),
  description: z.string().trim().max(1000),
});
export const edgeInput = z.object({
  source: z.string().min(1, "Choose a source"),
  target: z.string().min(1, "Choose a target"),
  relationship: z.enum(relationships),
  status: z.enum(statuses),
  evidence: z.string().trim().max(2000),
  userConfirmed: z.boolean(),
  confidence: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
}).superRefine((value, context) => {
  if (value.status === "CONFIRMED" && !value.evidence && !value.userConfirmed)
    context.addIssue({ code: "custom", path: ["evidence"], message: "Provide evidence or explicitly confirm this relationship." });
  if (value.status === "INFERRED" && value.userConfirmed)
    context.addIssue({ code: "custom", path: ["userConfirmed"], message: "An inferred relationship cannot be confirmed." });
});
export type EdgeInput = z.infer<typeof edgeInput>;

export function validateEdge(graph: DependencyGraph, input: unknown, editingId?: string): EdgeInput {
  const edge = edgeInput.parse(input);
  if (!graph.nodes.some((node) => node.id === edge.source) || !graph.nodes.some((node) => node.id === edge.target))
    throw new Error("Both dependency nodes must exist.");
  if (graph.nodes.some((node) => node.id === edge.target && (node.type === "API" || node.type === "ENDPOINT")))
    throw new Error("Choose a service, integration or workflow as the downstream target.");
  if (edge.source === edge.target) throw new Error("A node cannot depend on itself.");
  if (graph.edges.some((item) => item.id !== editingId && item.source === edge.source && item.target === edge.target && item.relationship === edge.relationship))
    throw new Error("This relationship already exists. Edit the existing dependency.");
  return edge;
}

export type GraphCommand =
  | { type: "sync"; nodes: DependencyNode[] }
  | { type: "node"; node: DependencyNode }
  | { type: "edge"; edge: DependencyEdge }
  | { type: "removeEdge"; id: string }
  | { type: "position"; id: string; position: Position }
  | { type: "example"; graph: DependencyGraph };

export function applyGraphCommand(graph: DependencyGraph, command: GraphCommand): DependencyGraph {
  if (command.type === "sync") {
    const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
    for (const node of command.nodes) if (!nodes.has(node.id)) nodes.set(node.id, node);
    return { ...graph, nodes: [...nodes.values()] };
  }
  if (command.type === "node") {
    nodeInput.parse(command.node);
    if (graph.nodes.some((node) => node.id === command.node.id)) throw new Error("Node already exists.");
    return { ...graph, nodes: [...graph.nodes, command.node] };
  }
  if (command.type === "edge") {
    const exists = graph.edges.some((edge) => edge.id === command.edge.id);
    const parsed = validateEdge(graph, command.edge, exists ? command.edge.id : undefined);
    const edge = { ...command.edge, ...parsed };
    return { ...graph, edges: [...graph.edges.filter((item) => item.id !== edge.id), edge] };
  }
  if (command.type === "removeEdge") return { ...graph, edges: graph.edges.filter((edge) => edge.id !== command.id) };
  if (command.type === "position") {
    if (!graph.nodes.some((node) => node.id === command.id)) throw new Error("Node not found.");
    return { ...graph, positions: { ...graph.positions, [command.id]: command.position } };
  }
  let next = applyGraphCommand(graph, { type: "sync", nodes: command.graph.nodes });
  for (const edge of command.graph.edges) {
    if (!next.edges.some((item) => item.id === edge.id || (item.source === edge.source && item.target === edge.target && item.relationship === edge.relationship)))
      next = applyGraphCommand(next, { type: "edge", edge });
  }
  return next;
}
