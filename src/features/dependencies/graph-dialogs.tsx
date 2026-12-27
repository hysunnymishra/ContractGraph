"use client";

import { useState, type FormEvent } from "react";
import { Dialog } from "@/components/dialog";
import { edgeInput, nodeInput, relationships, statuses, type DependencyEdge, type DependencyGraph, type GraphCommand } from "@/domain/dependencies/model";

type Run = (command: GraphCommand) => Promise<DependencyGraph>;
function message(cause: unknown) {
  return cause instanceof Error ? cause.message : "The change could not be saved.";
}
export function NodeDialog({ run, close }: { run: Run; close: () => void }) {
  const [type, setType] = useState<"SERVICE" | "INTEGRATION" | "WORKFLOW">("SERVICE");
  const [label, setLabel] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = nodeInput.safeParse({ type, label, description });
    if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    setBusy(true);
    try {
      const now = new Date().toISOString();
      await run({ type: "node", node: { ...parsed.data, id: crypto.randomUUID(), createdAt: now, updatedAt: now } });
      close();
    } catch (cause) { setError(message(cause)); } finally { setBusy(false); }
  }
  return <Dialog title="Add component" description="Register a service, integration or workflow in this browser." onClose={close}>
    <form className="api-form" onSubmit={(event) => void submit(event)}>
      <label className="field">Node type<select value={type} onChange={(event) => setType(event.target.value as typeof type)}>
        <option value="SERVICE">Internal service</option><option value="INTEGRATION">External integration</option><option value="WORKFLOW">Workflow</option>
      </select></label>
      <label className="field">Name<input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={100} /></label>
      <label className="field">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} /></label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="button secondary" onClick={close}>Cancel</button><button className="button primary" disabled={busy}>Save component</button></div>
    </form>
  </Dialog>;
}

export function EdgeDialog({ graph, run, close, edge }: { graph: DependencyGraph; run: Run; close: () => void; edge?: DependencyEdge }) {
  const [source, setSource] = useState(edge?.source || "");
  const [target, setTarget] = useState(edge?.target || "");
  const [relationship, setRelationship] = useState<DependencyEdge["relationship"]>(edge?.relationship || "PROVIDES_TO");
  const [status, setStatus] = useState<DependencyEdge["status"]>(edge?.status || "INFERRED");
  const [evidence, setEvidence] = useState(edge?.evidence || "");
  const [confirmed, setConfirmed] = useState(edge?.userConfirmed || false);
  const [confidence, setConfidence] = useState<DependencyEdge["confidence"]>(edge?.confidence);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = edgeInput.safeParse({ source, target, relationship, status, evidence, userConfirmed: confirmed, confidence });
    if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    setBusy(true);
    try {
      const now = new Date().toISOString();
      await run({ type: "edge", edge: { ...edge, ...parsed.data, id: edge?.id || crypto.randomUUID(), createdAt: edge?.createdAt || now, updatedAt: now } });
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
      <label className="field">Source<select value={source} onChange={(event) => setSource(event.target.value)}><option value="">Choose source</option>
        {options.map((node) => <option key={node.id} value={node.id}>{node.label} · {node.type}</option>)}</select></label>
      <label className="field">Target<select value={target} onChange={(event) => setTarget(event.target.value)}><option value="">Choose target</option>
        {options.filter((node) => !["API", "ENDPOINT"].includes(node.type)).map((node) => <option key={node.id} value={node.id}>{node.label} · {node.type}</option>)}</select></label>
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
