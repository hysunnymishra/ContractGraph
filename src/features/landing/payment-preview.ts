import { parseSpecification } from "@/domain/openapi/import";
import { compareContracts } from "@/domain/openapi/compare";
import { analyzeImpact } from "@/domain/dependencies/impact";
import { paymentDemoId, paymentGraph, paymentSpecs } from "@/data/payments-demo";
import type { Comparison, SpecVersion } from "@/domain/openapi/types";

export function paymentPreview() {
  const versions: SpecVersion[] = paymentSpecs.map((text,index)=>{
    const parsed = parseSpecification(text,"payment.json");
    return { id: "preview-v"+index, apiId: paymentDemoId, ...parsed, filename: "payment.json",
      importedAt: "2026-01-01T00:00:00Z", hash: "", validation: "Valid", demonstration: true };
  });
  const changes = compareContracts(versions[0].contract, versions[1].contract);
  const finding = changes.find(c=>c.location.endsWith("/properties/payment_status") && c.compatibility === "BREAKING");
  if (!finding) throw new Error("The fictional payment finding is missing.");
  const graph = paymentGraph(versions[0]);
  const service = graph.nodes.find(n=>n.id === "payment-demo-service");
  const edge = graph.edges.find(e=>e.id === "payment-demo-checkout");
  if (!service || !edge) throw new Error("The fictional payment graph is incomplete.");
  graph.nodes.push({ ...service, id:"preview-refund-workflow", type:"WORKFLOW", label:"Refund Workflow" });
  graph.edges.push({ ...edge, id:"preview-refund-edge", target:"preview-refund-workflow", status:"INFERRED",
    userConfirmed:false, evidence:"Fictional inferred workflow relationship" });
  const comparison: Comparison = { id:"preview-comparison", apiId:paymentDemoId, apiName:"Payments API",
    fromId:versions[0].id, toId:versions[1].id, fromVersion:"1.0.0", toVersion:"2.0.0",
    createdAt:"2026-01-01T00:00:00Z", changes:[finding] };
  const impacts = analyzeImpact(graph,comparison).filter(i=>i.precision === "FIELD");
  return { field:"payment_status", location:finding.location, explanation:finding.explanation,
    impacts: impacts.map(i=>({ id:i.node.id, label:i.node.label, direct:i.direct, status:i.status })) };
}
export type PaymentPreview = ReturnType<typeof paymentPreview>;
