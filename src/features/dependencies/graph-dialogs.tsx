"use client";

import { useState, type FormEvent } from "react";
import { Dialog } from "@/components/dialog";
import { criticalities, edgeInput, nodeInput, relationships, statuses, type ContractLocation, type Criticality, type DependencyNode, type DependencyEdge, type DependencyGraph, type GraphCommand } from "@/domain/dependencies/model";
import { FieldPicker } from "./field-picker";

type Run = (command: GraphCommand) => Promise<DependencyGraph>;
function message(cause: unknown) {
  return cause instanceof Error ? cause.message : "The change could not be saved.";
}
export function NodeDialog({ run, close, node }: { run: Run; close: () => void; node?: DependencyNode }) {
  const [type, setType] = useState<"SERVICE" | "INTEGRATION" | "WORKFLOW">(node?.type === "WORKFLOW" || node?.type === "INTEGRATION" ? node.type : "SERVICE");
  const [label, setLabel] = useState(node?.label || "");
  const [description, setDescription] = useState(node?.description || "");
  const [owner, setOwner] = useState(node?.owner || "");
  const [environment, setEnvironment] = useState(node?.environment || "");
  const [criticality, setCriticality] = useState<Criticality>(node?.criticality || "UNSPECIFIED");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = nodeInput.safeParse({ type, label, description, owner, environment, criticality });
    if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    setBusy(true);
    try {
      const now = new Date().toISOString();
      const record = { ...node, ...parsed.data, id: node?.id || crypto.randomUUID(), createdAt: node?.createdAt || now, updatedAt: now };
      await run(node ? { type: "updateNode", node: record } : { type: "node", node: record });
      close();
    } catch (cause) { setError(message(cause)); } finally { setBusy(false); }
  }
  return <Dialog title={node ? "Edit component" : "Add component"} description="Register a service, integration or workflow in this browser." onClose={close}>
    <form className="api-form" onSubmit={(event) => void submit(event)}>
      <label className="field">Node type<select value={type} disabled={Boolean(node)} onChange={(event) => setType(event.target.value as typeof type)}>
        <option value="SERVICE">Internal service</option><option value="INTEGRATION">External integration</option><option value="WORKFLOW">Workflow</option>
      </select></label>
      <label className="field">Name<input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={100} /></label>
      <label className="field">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} /></label>
      <label className="field">Owner or team<input value={owner} onChange={(event) => setOwner(event.target.value)} maxLength={100} /></label>
      <label className="field">Environment<input value={environment} onChange={(event) => setEnvironment(event.target.value)} maxLength={80} /></label>
      <label className="field">Criticality<select value={criticality} onChange={(event) => setCriticality(event.target.value as Criticality)}>
        {criticalities.map((item) => <option key={item}>{item}</option>)}</select></label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="button secondary" onClick={close}>Cancel</button><button className="button primary" disabled={busy}>Save component</button></div>
    </form>
  </Dialog>;
}

export function EdgeDialog({ graph, run, close, edge, connection }: { graph: DependencyGraph; run: Run; close: () => void; edge?: DependencyEdge; connection?: { source: string; target: string } }) {
  const [source, setSource] = useState(edge?.source || connection?.source || "");
  const [target, setTarget] = useState(edge?.target || connection?.target || "");
  const [location, setLocation] = useState<ContractLocation | undefined>(edge?.location);
  const [fieldScoped, setFieldScoped] = useState(Boolean(edge?.location));
  const sourceNode = graph.nodes.find((node) => node.id === source);
  const [relationship, setRelationship] = useState<DependencyEdge["relationship"]>(edge?.relationship || "PROVIDES_TO");
  const [status, setStatus] = useState<DependencyEdge["status"]>(edge?.status || "INFERRED");
  const [evidence, setEvidence] = useState(edge?.evidence || "");
  const [confirmed, setConfirmed] = useState(edge?.userConfirmed || false);
  const [confidence, setConfidence] = useState<DependencyEdge["confidence"]>(edge?.confidence);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (fieldScoped && !location) { setError("Choose a contract field."); return; }
    const parsed = edgeInput.safeParse({ source, target, relationship, status, evidence, userConfirmed: confirmed, confidence, location: fieldScoped ? location : undefined });
    if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    setBusy(true);
    try {
      const now = new Date().toISOString();
      await run({ type: "edge", edge: { ...edge, ...parsed.data, location: parsed.data.location, id: edge?.id || crypto.randomUUID(), createdAt: edge?.createdAt || now, updatedAt: now } });
      close();
    } catch (cause) { setError(message(cause)); } finally { setBusy(false); }
  }
  async function remove() {
    if (!edge || !window.confirm("Remove this dependency?")) return;
    setBusy(true);
    try { await run({ type: "removeEdge", id: edge.id }); close(); }
    catch (cause) { setError(message(cause)); } finally { setBusy(false); }
  }
  const options = [...graph.nodes].sort((a, b) => a.label.localeCompare(b.label));
  return <Dialog title={edge ? "Edit dependency" : "Register dependency"} description="Relationships point from the upstream component to its downstream consumer." onClose={close}>
    <form className="api-form" onSubmit={(event) => void submit(event)}>
      <label className="field">Source<select value={source} onChange={(event) => { setSource(event.target.value); setLocation(undefined); setFieldScoped(false); }}><option value="">Choose source</option>
        {options.map((node) => <option key={node.id} value={node.id}>{node.label} · {node.type}</option>)}</select></label>
      <label className="field">Target<select value={target} onChange={(event) => setTarget(event.target.value)}><option value="">Choose target</option>
        {options.filter((node) => !["API", "ENDPOINT"].includes(node.type)).map((node) => <option key={node.id} value={node.id}>{node.label} · {node.type}</option>)}</select></label>
      {sourceNode?.type === "ENDPOINT" && <label className="check-label"><input type="checkbox" checked={fieldScoped} onChange={(event) => { setFieldScoped(event.target.checked); if (!event.target.checked) setLocation(undefined); }} /> Track a specific contract field</label>}
      {fieldScoped && sourceNode && <FieldPicker key={source} source={sourceNode} value={location} onChange={setLocation} />}
      <label className="field">Relationship<select value={relationship} onChange={(event) => setRelationship(event.target.value as typeof relationship)}>
        {relationships.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="field">Status<select value={status} onChange={(event) => { setStatus(event.target.value as typeof status); setConfirmed(false); }}>
        {statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="field">Evidence description<textarea value={evidence} onChange={(event) => setEvidence(event.target.value)} maxLength={2000} /></label>
      {status === "CONFIRMED" ? <label className="check-label"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> I confirm this dependency</label> :
        <label className="field">Confidence (optional)<select value={confidence || ""} onChange={(event) => setConfidence((event.target.value || undefined) as typeof confidence)}>
          <option value="">Unspecified</option><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select></label>}
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="dialog-actions">{edge && <button type="button" className="button danger" disabled={busy} onClick={() => void remove()}>Remove</button>}
        <button type="button" className="button secondary" onClick={close}>Cancel</button><button className="button primary" disabled={busy}>Save dependency</button></div>
    </form>
  </Dialog>;
}
