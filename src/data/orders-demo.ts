import { apiNodeId, endpointNodeId, type DependencyGraph, type DependencyNode, type DependencyEdge } from "@/domain/dependencies/model";

export const demoOrdersId = "demo-orders";
export const demoOrdersSpecs = ["1.0.0", "2.0.0"].map((version, index) => {
  const schema = { type: "object", properties: {
    id: { type: "string" }, ...(index === 0 ? { total: { type: "number" } } : { currency: { type: "string" } }),
  } };
  const operation = { responses: { "200": { description: "Orders", content: { "application/json": { schema } } } } };
  return JSON.stringify({ openapi: "3.0.3", info: { title: "Fictional Orders API", version }, paths: { "/orders": { get: operation } } });
});

export function ordersDemoGraph(): DependencyGraph {
  const now = new Date().toISOString();
  const node = (id: string, type: DependencyNode["type"], label: string, extra: Partial<DependencyNode> = {}): DependencyNode =>
    ({ id, type, label, description: "Fictional demonstration component", demonstration: true, createdAt: now, updatedAt: now, ...extra });
  const endpoint = endpointNodeId(demoOrdersId, "get", "/orders");
  const edge = (id: string, source: string, target: string, status: DependencyEdge["status"], evidence: string): DependencyEdge =>
    ({ id, source, target, relationship: "PROVIDES_TO", status, evidence, userConfirmed: status === "CONFIRMED",
      demonstration: true, createdAt: now, updatedAt: now });
  return {
    nodes: [
      node(apiNodeId(demoOrdersId), "API", "Orders API", { apiId: demoOrdersId }),
      node(endpoint, "ENDPOINT", "GET /orders", { apiId: demoOrdersId, path: "/orders", method: "get" }),
      node("demo-billing", "SERVICE", "Billing Service"),
      node("demo-analytics", "WORKFLOW", "Analytics Workflow"),
      node("demo-integration", "INTEGRATION", "Ledger Integration"),
    ],
    edges: [
      edge("demo-orders-billing", endpoint, "demo-billing", "CONFIRMED", "Fictional example: billing consumes order totals."),
      edge("demo-billing-analytics", "demo-billing", "demo-analytics", "INFERRED", "Fictional example: analytics may use billing summaries."),
      edge("demo-orders-ledger", apiNodeId(demoOrdersId), "demo-integration", "INFERRED", "Fictional example: ledger consumption needs verification."),
    ],
    positions: {},
  };
}
