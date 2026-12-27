import { apiNodeId, endpointNodeId, type DependencyGraph, type DependencyNode, type DependencyEdge } from "@/domain/dependencies/model";
import { locationFromFact } from "@/domain/dependencies/locations";
import type { SpecVersion } from "@/domain/openapi/types";

export const paymentDemoId = "contractgraph-demo-payments";
export const paymentSpecs = ["1.0.0", "2.0.0"].map((version, index) => JSON.stringify({
  openapi: "3.0.3", info: { title: "Fictional Payment Processing API", version },
  paths: { "/payments/{id}": { get: {
    parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
    responses: { ...(index === 0 ? { "404": { description: "Fictional missing payment" } } : {}), "200": { description: "Payment", content: { "application/json": { schema: {
      type: "object", properties: { id: { type: "string" }, ...(index === 0 ? { payment_status: { type: "string" } } : {}) },
    } } } } },
  } } },
}));

export function paymentGraph(version: SpecVersion): DependencyGraph {
  const now = new Date().toISOString();
  const api = apiNodeId(paymentDemoId);
  const endpoint = endpointNodeId(paymentDemoId, "get", "/payments/{id}");
  const node = (id: string, type: DependencyNode["type"], label: string, extra: Partial<DependencyNode> = {}): DependencyNode => ({
    id, type, label, description: "Fictional demonstration component", demonstration: true, createdAt: now, updatedAt: now, ...extra,
  });
  const field = (name: string) => {
    const fact = version.contract.facts.find((item) => item.kind === "property" && item.direction === "response" && item.location.endsWith("/properties/" + name));
    return fact ? locationFromFact(paymentDemoId, version.id, fact) : undefined;
  };
  const edge = (id: string, source: string, target: string, status: DependencyEdge["status"], location?: DependencyEdge["location"]): DependencyEdge => ({
    id: "payment-demo-" + id, source, target, status, relationship: "PROVIDES_TO", userConfirmed: status === "CONFIRMED",
    evidence: "Fictional demonstration relationship", demonstration: true, createdAt: now, updatedAt: now, location,
  });
  return { nodes: [
    node(api, "API", "Payment Processing API", { apiId: paymentDemoId }),
    node(endpoint, "ENDPOINT", "GET /payments/{id}", { apiId: paymentDemoId, path: "/payments/{id}", method: "get" }),
    node("payment-demo-service", "SERVICE", "Payment Service", { criticality: "HIGH", owner: "Fictional Payments Team" }),
    node("payment-demo-checkout", "WORKFLOW", "Checkout Workflow", { criticality: "HIGH" }),
    node("payment-demo-refund", "SERVICE", "Refund Service"),
    node("payment-demo-confirmation", "WORKFLOW", "Order Confirmation Workflow"),
    node("payment-demo-reporting", "SERVICE", "Reporting Service"),
    node("payment-demo-unrelated", "INTEGRATION", "Unrelated Integration"),
  ], edges: [
    edge("status", endpoint, "payment-demo-service", "CONFIRMED", field("payment_status")),
    edge("id", endpoint, "payment-demo-refund", "CONFIRMED", field("id")),
    edge("checkout", "payment-demo-service", "payment-demo-checkout", "CONFIRMED"),
    edge("confirmation", "payment-demo-checkout", "payment-demo-confirmation", "INFERRED"),
    edge("reporting", api, "payment-demo-reporting", "INFERRED"),
  ], positions: {} };
}
