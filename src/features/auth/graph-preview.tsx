"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, CheckCircle2, GitBranch, RotateCcw, Server, Workflow, Zap } from "lucide-react";
import type { PaymentPreview } from "@/features/landing/payment-preview";

const nodes = [
  { id: "payment-demo-service", label: "Payment Service", relation: "Reads payment_status", kind: "Service", icon: Server },
  { id: "payment-demo-checkout", label: "Checkout Workflow", relation: "Uses Payment Service", kind: "Workflow", icon: Workflow },
  { id: "payment-demo-refund", label: "Refund Service", relation: "Reads id", kind: "Service", icon: Server },
] as const;

export function GraphPreview({ preview }: { preview: PaymentPreview }) {
  const [simulated, setSimulated] = useState(false);
  const [selected, setSelected] = useState("endpoint");
  const selectedNode = nodes.find(node => node.id === selected);
  const selectedImpact = preview.impacts.find(impact => impact.id === selected);
  const shownImpacts = preview.impacts.filter(impact => nodes.some(node => node.id === impact.id));
  const direct = shownImpacts.filter(impact => impact.direct).length;
  const indirect = shownImpacts.length - direct;
  const detail = selected === "endpoint"
    ? simulated
      ? "The proposed contract no longer returns payment_status. Follow the highlighted paths to see which registered consumers may need changes."
      : "This endpoint returns payment_status and id. The graph shows which example consumers read each field."
    : !simulated
      ? selectedNode?.id === "payment-demo-checkout"
        ? "This workflow uses the output from Payment Service. That makes it an indirect consumer of the contract."
        : selectedNode?.id === "payment-demo-refund"
          ? "Refund Service reads id, not payment_status."
          : "Payment Service reads payment_status directly from this endpoint."
      : selectedImpact
        ? selectedImpact.direct
          ? "A registered field dependency reads the removed property. Review how this service handles a missing value."
          : "A registered downstream relationship leads to this workflow. Verify it still behaves correctly."
        : "No matching field dependency connects Refund Service to payment_status. Its registered dependency reads id, which is unchanged in this field example.";

  function nodeCard(node: typeof nodes[number]) {
    const impact = preview.impacts.find(item => item.id === node.id);
    const state = simulated ? impact ? impact.direct ? "direct" : "indirect" : "unmatched" : "normal";
    const Icon = node.icon;
    return <button type="button" className={`cg-graph-node cg-graph-node--${state}`} aria-pressed={selected === node.id} onClick={() => setSelected(node.id)}>
      <span className="cg-graph-node-top"><Icon size={16} aria-hidden="true"/><span>{node.kind}</span></span>
      <strong>{node.label}</strong>
      <span className="cg-graph-relation">{node.relation}</span>
      {simulated && <span className="cg-graph-tag">{impact ? impact.direct ? "Direct impact" : "Indirect impact" : "No field match"}</span>}
    </button>;
  }

  return <section className={`cg-graph-glass${simulated ? " cg-graph-simulated" : ""}`} aria-label="Fictional payment change demonstration">
    <header className="cg-graph-header">
      <span className="cg-graph-icon"><GitBranch size={19} aria-hidden="true"/></span>
      <div><h2>Dependency explorer</h2><p>One field change, traced downstream.</p></div>
      <span className="cg-graph-demo-label">Sample</span>
    </header>
    <div className="cg-graph-stage">
      <div className="cg-graph-source-wrap">
        <button type="button" className="cg-graph-source" aria-pressed={selected === "endpoint"} onClick={() => setSelected("endpoint")}>
          <span className="cg-graph-source-title"><span>GET</span> <code>/payments/&#123;id&#125;</code></span>
          <span className="cg-graph-source-caption">{simulated ? "Proposed contract" : "Original contract"}</span>
          <span className="cg-graph-field"><code>{preview.field}</code><span className={simulated ? "cg-graph-field-removed" : ""}>{simulated ? "Removed" : "string"}</span></span>
        </button>
      </div>
      <div className="cg-graph-split" aria-hidden="true"><span/><span/></div>
      <div className="cg-graph-branches">
        <div className="cg-graph-lane cg-graph-lane--affected">
          {nodeCard(nodes[0])}
          <div className="cg-graph-down" aria-hidden="true"><ArrowDown size={16}/></div>
          {nodeCard(nodes[1])}
        </div>
        <div className="cg-graph-lane">
          {nodeCard(nodes[2])}
          <p className="cg-graph-other-field"><CheckCircle2 size={14} aria-hidden="true"/> Different response field</p>
        </div>
      </div>
      <div className="cg-graph-stage-caption">Selected field dependencies · not a live outage</div>
    </div>
    <div className="cg-graph-evidence" aria-live="polite">
      <div className="cg-graph-insight-title"><strong>{selectedNode?.label ?? (simulated ? "Field removed" : "Inspect the contract")}</strong>
        {simulated && <span>{direct} direct · {indirect} indirect shown</span>}
      </div>
      <p>{detail}</p>
    </div>
    <div className="cg-graph-controls">
      <button type="button" className="cg-btn cg-btn-green" onClick={() => { setSimulated(!simulated); setSelected(simulated ? "endpoint" : "payment-demo-service"); }}>
        {simulated ? <RotateCcw size={16}/> : <Zap size={16}/>} {simulated ? "Reset demonstration" : "Simulate API change"}
      </button>
      <Link href="/demo/analyze?sample=payments" className="cg-graph-link">Open full example <ArrowRight size={15}/></Link>
    </div>
  </section>;
}
