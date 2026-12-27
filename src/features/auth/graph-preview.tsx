"use client";

import { useState } from "react";
import { ArrowRight, GitBranch, RotateCcw, Zap } from "lucide-react";
import type { PaymentPreview } from "@/features/landing/payment-preview";

const nodes = [
  { id:"api", label:"Payments API", kind:"API" },
  { id:"endpoint", label:"GET /payments/{id}", kind:"Endpoint" },
  { id:"payment-demo-service", label:"Payment Service", kind:"Service" },
  { id:"payment-demo-checkout", label:"Checkout Workflow", kind:"Workflow" },
  { id:"preview-refund-workflow", label:"Refund Workflow", kind:"Workflow" },
  { id:"payment-demo-unrelated", label:"Reporting Integration", kind:"Integration" },
];
export function GraphPreview({ preview }: { preview: PaymentPreview }) {
  const [simulated,setSimulated] = useState(false);
  const [selected,setSelected] = useState("endpoint");
  const impact = preview.impacts.find(i=>i.id === selected);
  const selectedNode = nodes.find(n=>n.id === selected);
  return <section className="preview-window" aria-label="Fictional payment change demonstration">
    <div className="preview-bar"><span className="preview-dots"><i/><i/><i/></span><strong>Dependency explorer</strong><span>Fictional demo</span></div>
    <div className="preview-state" aria-live="polite"><span className="eyebrow">{simulated ? "Proposed contract change" : "Original contract"}</span>
      <div className="preview-field"><code>response.{preview.field}</code><span className={simulated ? "field-removed" : ""}>{simulated ? "Removed" : "string"}</span></div>
    </div>
    <div className="preview-canvas graph-demo">
      <div className="preview-nodes">{nodes.map((node, index)=>{
        const affected = simulated ? preview.impacts.find(i=>i.id === node.id) : undefined;
        return <button key={node.id} type="button" aria-pressed={selected === node.id}
          onClick={()=>setSelected(node.id)} className={["preview-node",index < 4 ? "path-node" : "unrelated-node",selected===node.id?"selected":"",affected?(affected.direct?"direct-impact":"possible-impact"):""].join(" ")}>
          <small>{node.kind}{affected ? (affected.direct ? " · Direct" : " · Potential") : ""}</small><strong>{node.label}</strong>
      </button>;
      })}</div>
      <div className="preview-relationships">
        <strong>Registered path</strong>
        <span>Payments API → GET /payments/{'{id}'} → Payment Service → Checkout Workflow</span>
        <span>Reporting Integration · No registered path to this field</span>
      </div>
    </div>
    <div className="preview-evidence" aria-live="polite">
      <strong>{simulated ? "Potential impact" : selectedNode?.label}</strong>
      <p>{simulated ? (impact ? (impact.direct ? "A registered field dependency uses the removed response property." : "A downstream relationship may propagate the change to this workflow.") :
        selected === "payment-demo-unrelated" ? "No field dependency connects this integration to the changed property." : preview.explanation+" This is a fictional scenario, not a production outage.") : "Select a component or simulate a contract change to inspect its impact."}</p>
    </div>
    <div className="preview-controls">
      <button type="button" className="button primary" onClick={()=>{setSimulated(!simulated);setSelected("endpoint");}}>
        {simulated ? <RotateCcw size={16}/> : <Zap size={16}/>} {simulated ? "Reset demonstration" : "Simulate API change"}
      </button>
      <span><GitBranch size={15}/> {simulated ? "Potential impact" : "Contract graph"} <ArrowRight size={14}/></span>
    </div>
  </section>;
}
