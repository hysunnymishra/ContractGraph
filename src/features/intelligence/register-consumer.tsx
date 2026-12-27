"use client";

import { useState } from "react";
import { Dialog } from "@/components/dialog";
import { locationFromFact } from "@/domain/dependencies/locations";
import { edgeInput, endpointNodeId, type DependencyEdge, type DependencyGraph, type DependencyNode, type GraphCommand } from "@/domain/dependencies/model";
import type { Change, Comparison, SpecVersion } from "@/domain/openapi/types";

export function RegisterConsumer({ graph, comparison, finding, versions, run, close }: {
  graph: DependencyGraph; comparison: Comparison; finding: Change; versions: SpecVersion[];
  run: (command: GraphCommand) => Promise<DependencyGraph>; close: () => void;
}) {
  const [consumer, setConsumer] = useState("");
  const [name, setName] = useState("");
  const [workflow, setWorkflow] = useState("");
  const [workflowName, setWorkflowName] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [workflowConfirmed, setWorkflowConfirmed] = useState(false);
  const [review, setReview] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const removed = finding.ruleId.endsWith(".remove");
  const version = versions.find(v => v.id === (removed ? comparison.fromId : comparison.toId));
  const source = endpointNodeId(comparison.apiId, finding.method, finding.path);
  const fact = version?.contract.facts.filter(f => f.path === finding.path && f.method === finding.method &&
    (finding.location === f.location || finding.location.startsWith(f.location + "/")))
    .sort((a,b) => b.location.length - a.location.length).find(f => locationFromFact(comparison.apiId, version.id, f));
  const location = fact && version ? locationFromFact(comparison.apiId, version.id, fact) : undefined;
  const components = graph.nodes.filter(n => ["SERVICE", "INTEGRATION"].includes(n.type));
  const workflows = graph.nodes.filter(n => n.type === "WORKFLOW");
  function prepare() {
    if (!location || !graph.nodes.some(n => n.id === source)) throw new Error("This finding has no supported field location. Use the graph editor to register a broader dependency.");
    if (!consumer || (consumer === "new" && !name.trim())) throw new Error("Select or name a consuming component.");
    if (workflow === "new" && !workflowName.trim()) throw new Error("Enter a workflow name.");
  }
  function draft() {
    const now = new Date().toISOString();
    const nodes: DependencyNode[] = [];
    function makeNode(label: string, type: "SERVICE" | "WORKFLOW") {
      const node = { id: crypto.randomUUID(), label: label.trim(), type, description: "", createdAt: now, updatedAt: now };
      nodes.push(node); return node.id;
    }
    const target = consumer === "new" ? makeNode(name, "SERVICE") : consumer;
    const downstream = workflow === "new" ? makeNode(workflowName, "WORKFLOW") : workflow;
    const edges: DependencyEdge[] = [{ id: crypto.randomUUID(), source, target, relationship: "PROVIDES_TO",
      status: confirmed ? "CONFIRMED" : "INFERRED", userConfirmed: confirmed, evidence: "", location,
      createdAt: now, updatedAt: now }];
    if (downstream) edges.push({ id: crypto.randomUUID(), source: target, target: downstream, relationship: "FEEDS",
      status: workflowConfirmed ? "CONFIRMED" : "INFERRED", userConfirmed: workflowConfirmed, evidence: "", createdAt: now, updatedAt: now });
    return { type: "registerConsumer" as const, nodes, edges };
  }
  async function save() {
    setBusy(true); setError("");
    try { prepare(); const command = draft(); for (const edge of command.edges) edgeInput.parse(edge); await run(command); close(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save relationships."); }
    finally { setBusy(false); }
  }
  return <Dialog title="Register a consumer" description="Record a relationship for this finding. Nothing is saved until you confirm the review." onClose={close}>
    <div className="api-form">
      <p><strong>{finding.method.toUpperCase()} {finding.path}</strong><br/>Contract version · {version?.version || "Unavailable"}</p>
      <p className="pointer">Field <code>{location?.pointer || "No supported field location"}</code></p>
      {review ? <>
        <h3>Review relationships</h3>
        <p>{finding.method.toUpperCase()} {finding.path} → {consumer === "new" ? name : components.find(n => n.id === consumer)?.label} · {confirmed ? "Confirmed" : "Inferred"}</p>
        {workflow && <p>→ {workflow === "new" ? workflowName : workflows.find(n => n.id === workflow)?.label} · {workflowConfirmed ? "Confirmed" : "Inferred"}</p>}
      </> : <>
        <label className="field">Consuming component<select value={consumer} onChange={e => setConsumer(e.target.value)}>
          <option value="">Choose component</option><option value="new">Create service</option>
          {components.map(n => <option key={n.id} value={n.id}>{n.label} · {n.type}</option>)}</select></label>
        {consumer === "new" && <label className="field">Service name<input maxLength={100} value={name} onChange={e => setName(e.target.value)}/></label>}
        <label className="field">Downstream workflow (optional)<select value={workflow} onChange={e => { setWorkflow(e.target.value); setWorkflowConfirmed(false); }}>
          <option value="">None</option><option value="new">Create workflow</option>{workflows.map(n => <option key={n.id} value={n.id}>{n.label}</option>)}</select></label>
        {workflow === "new" && <label className="field">Workflow name<input maxLength={100} value={workflowName} onChange={e => setWorkflowName(e.target.value)}/></label>}
        {workflow && <label className="check-label"><input type="checkbox" checked={workflowConfirmed} onChange={e => setWorkflowConfirmed(e.target.checked)}/> I confirm the service feeds this workflow</label>}
        <label className="check-label"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/> I confirm the consumer uses this field</label>
      </>}
      {error && <p role="alert" className="field-error">{error}</p>}
      <div className="dialog-actions"><button className="button secondary" onClick={close} disabled={busy}>Cancel</button>
        {review ? <><button className="button secondary" onClick={() => setReview(false)}>Back</button><button className="button primary" disabled={busy} onClick={() => void save()}>Save relationships</button></> :
          <button className="button primary" onClick={() => { try { prepare(); setError(""); setReview(true); } catch (cause) { setError(cause instanceof Error ? cause.message : "Check the form."); } }}>Review relationships</button>}</div>
    </div>
  </Dialog>;
}
