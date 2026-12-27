import { z } from "zod";

export const nodeTypes = ["API", "ENDPOINT", "SERVICE", "INTEGRATION", "WORKFLOW"] as const;
export const statuses = ["CONFIRMED", "INFERRED"] as const;
export const relationships = ["PROVIDES_TO", "FEEDS", "SUPPORTS"] as const;
export type NodeType = typeof nodeTypes[number];
export type DependencyStatus = typeof statuses[number];
export type Relationship = typeof relationships[number];
export type Position = { x: number; y: number };
export const criticalities = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "UNSPECIFIED"] as const;
export type Criticality = typeof criticalities[number];
export type ContractLocation = {
  apiId: string; versionId: string; path: string; method: string;
  direction: "request" | "response"; status?: string; media?: string; pointer: string;
};

export type DependencyNode = {
  id: string; type: NodeType; label: string; description: string;
  apiId?: string; path?: string; method?: string; demonstration?: boolean;
  owner?: string; criticality?: Criticality; environment?: string;
  createdAt: string; updatedAt: string;
};
export type DependencyEdge = {
  id: string; source: string; target: string; relationship: Relationship;
  status: DependencyStatus; evidence: string; userConfirmed: boolean;
  confidence?: "LOW" | "MEDIUM" | "HIGH";
  location?: ContractLocation;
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
  owner: z.string().trim().max(100).optional(),
  criticality: z.enum(criticalities).optional(),
  environment: z.string().trim().max(80).optional(),
});
export const edgeInput = z.object({
  source: z.string().min(1, "Choose a source"),
  target: z.string().min(1, "Choose a target"),
  relationship: z.enum(relationships),
  status: z.enum(statuses),
  evidence: z.string().trim().max(2000),
  userConfirmed: z.boolean(),
  confidence: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  location: z.object({
    apiId: z.string().min(1), versionId: z.string().min(1), path: z.string().startsWith("/"),
    method: z.string().min(1), direction: z.enum(["request", "response"]),
    status: z.string().optional(), media: z.string().optional(), pointer: z.string().startsWith("/"),
  }).optional(),
}).superRefine((value, context) => {
  if (value.status === "CONFIRMED" && !value.evidence && !value.userConfirmed)
    context.addIssue({ code: "custom", path: ["evidence"], message: "Provide evidence or explicitly confirm this relationship." });
  if (value.status === "INFERRED" && value.userConfirmed)
    context.addIssue({ code: "custom", path: ["userConfirmed"], message: "An inferred relationship cannot be confirmed." });
});
export type EdgeInput = z.infer<typeof edgeInput>;

const pointerPart = (value: string) => value.replace(/~/g, "~0").replace(/\//g, "~1");

function validLocation(location: ContractLocation): boolean {
  const prefix = "/paths/" + pointerPart(location.path) + "/" + location.method.toLowerCase() + "/";
  if (!location.pointer.startsWith(prefix)) return false;
  const part = location.pointer.slice(prefix.length);
  if (location.direction === "response") {
    if (!location.status || !part.startsWith("responses/" + pointerPart(location.status) + "/")) return false;
  } else if (part.startsWith("responses/")) return false;
  return !location.media || part.includes("content/" + pointerPart(location.media) + "/");
}

function sameLocation(a?: ContractLocation, b?: ContractLocation): boolean {
  if (!a || !b) return a === b;
  return a.apiId === b.apiId && a.versionId === b.versionId && a.path === b.path &&
    a.method.toLowerCase() === b.method.toLowerCase() && a.direction === b.direction &&
    a.status === b.status && a.media === b.media && a.pointer === b.pointer;
}

export function validateEdge(graph: DependencyGraph, input: unknown, editingId?: string): EdgeInput {
  const edge = edgeInput.parse(input);
  if (!graph.nodes.some((node) => node.id === edge.source) || !graph.nodes.some((node) => node.id === edge.target))
    throw new Error("Both dependency nodes must exist.");
  if (graph.nodes.some((node) => node.id === edge.target && (node.type === "API" || node.type === "ENDPOINT")))
    throw new Error("Choose a service, integration or workflow as the downstream target.");
  if (edge.source === edge.target) throw new Error("A node cannot depend on itself.");
  if (edge.location && !validLocation(edge.location))
    throw new Error("The contract field does not match its direction, status or media type.");
  if (edge.location && edge.source !== endpointNodeId(edge.location.apiId, edge.location.method, edge.location.path))
    throw new Error("Field dependencies must start at their API endpoint.");
  if (graph.edges.some((item) => item.id !== editingId && item.source === edge.source && item.target === edge.target && item.relationship === edge.relationship && sameLocation(item.location, edge.location)))
    throw new Error("This relationship already exists. Edit the existing dependency.");
  return edge;
}

export type GraphCommand =
  | { type: "registerConsumer"; nodes: DependencyNode[]; edges: DependencyEdge[] }
  | { type: "sync"; nodes: DependencyNode[] }
  | { type: "node"; node: DependencyNode }
  | { type: "updateNode"; node: DependencyNode }
  | { type: "removeNode"; id: string }
  | { type: "positions"; positions: Record<string, Position> }
  | { type: "edge"; edge: DependencyEdge }
  | { type: "removeEdge"; id: string }
  | { type: "position"; id: string; position: Position }
  | { type: "example"; graph: DependencyGraph };

export function applyGraphCommand(graph: DependencyGraph, command: GraphCommand): DependencyGraph {
  if (command.type === "registerConsumer") {
    let next = graph;
    for (const node of command.nodes) {
      if (next.nodes.some(item => item.type === node.type && item.label.trim().toLowerCase() === node.label.trim().toLowerCase()))
        throw new Error("A component with this name already exists. Select it instead.");
      next = applyGraphCommand(next, { type: "node", node });
    }
    for (const edge of command.edges) {
      if (next.edges.some(item => item.id === edge.id)) throw new Error("Relationship already exists.");
      next = applyGraphCommand(next, { type: "edge", edge });
    }
    return next;
  }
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
  if (command.type === "updateNode") {
    nodeInput.parse(command.node);
    const existing = graph.nodes.find((node) => node.id === command.node.id);
    if (!existing || !["SERVICE", "INTEGRATION", "WORKFLOW"].includes(existing.type) || existing.type !== command.node.type)
      throw new Error("Only registered components can be edited.");
    return { ...graph, nodes: graph.nodes.map((node) => node.id === existing.id ? command.node : node) };
  }
  if (command.type === "removeNode") {
    const node = graph.nodes.find((item) => item.id === command.id);
    if (!node || ["API", "ENDPOINT"].includes(node.type)) throw new Error("Only registered components can be removed.");
    const positions = { ...graph.positions }; delete positions[command.id];
    return { ...graph, positions, nodes: graph.nodes.filter((item) => item.id !== command.id),
      edges: graph.edges.filter((edge) => edge.source !== command.id && edge.target !== command.id) };
  }
  if (command.type === "positions") {
    const ids = new Set(graph.nodes.map((node) => node.id));
    return { ...graph, positions: { ...graph.positions, ...Object.fromEntries(Object.entries(command.positions).filter(([id]) => ids.has(id))) } };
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
