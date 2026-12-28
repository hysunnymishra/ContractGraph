"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/features/catalog/workspace-provider";
import { intelligenceStore } from "@/data/intelligence-store";
import { graphCommand } from "@/data/dependency-store";
import { paymentGraph } from "@/data/payments-demo";
import type { Comparison, SpecVersion } from "@/domain/openapi/types";
import { FileCode2, ArrowLeftRight, Upload } from "lucide-react";
import { useSpecPreview } from "./use-spec-preview";

const countLabel = (count: number, noun: string) => count + " " + noun + (count === 1 ? "" : "s");
export function GuidedAnalysis({ autoSample = false }: { autoSample?: boolean }) {
  const router = useRouter();
  const { catalog, saveAnalysis, registerPaymentsExample, ready, error: storageError } = useWorkspace();
  const [apiId, setApiId] = useState("");
  const [original, setOriginal] = useState<File>();
  const [updated, setUpdated] = useState<File>();
  const originalPreview = useSpecPreview(original);
  const updatedPreview = useSpecPreview(updated);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const worker = useRef<Worker | null>(null);
  const watchdog = useRef<number | undefined>(undefined);
  const operation = useRef(0);
  const inFlight = useRef(false);
  const startedSample = useRef(false);
  useEffect(() => () => { operation.current++; worker.current?.terminate(); window.clearTimeout(watchdog.current); }, []);
  function cancel() {
    operation.current++;
    worker.current?.terminate(); worker.current = null; window.clearTimeout(watchdog.current); inFlight.current = false; setBusy(false);
  }
  function choose(file: File | undefined, setter: (file: File | undefined) => void) {
    setError("");
    setter(file);
  }
  async function analyze() {
    if (!originalPreview?.version || !updatedPreview?.version || inFlight.current || !ready) return;
    inFlight.current = true;
    const token = ++operation.current;
    setBusy(true); setError("");
    try {
      // Explicit selection preserves identity without guessing that equal titles are the same API.
      const targetId = apiId || crypto.randomUUID();
      const existing = apiId ? await intelligenceStore.versions(apiId) : [];
      const reuse = (version: SpecVersion) => existing.find(item => item.hash === version.hash) || version;
      const before = reuse(originalPreview.version);
      const after = reuse(updatedPreview.version);
      if (operation.current !== token) return;
      let instance: Worker;
      try { instance = new Worker(new URL("../../domain/openapi/analysis-worker.ts", import.meta.url)); }
      catch { setError("The analysis worker could not start. Reload and retry."); inFlight.current = false; setBusy(false); return; }
      worker.current = instance;
      const payload = { kind: "compare", apiId: targetId, original: before, updated: after };
      watchdog.current = window.setTimeout(() => {
        instance.terminate(); worker.current = null; inFlight.current = false; setBusy(false);
        setError("Analysis timed out. Your files are unchanged. Please retry.");
      }, 30000);
      instance.onmessage = async (event: MessageEvent<{ ready?: boolean; error?: string; versions?: SpecVersion[]; comparison?: Comparison }>) => {
        if (event.data.ready) { instance.postMessage(payload); return; }
        window.clearTimeout(watchdog.current);
        instance.terminate(); worker.current = null;
        if (operation.current !== token) return;
        try {
          if (event.data.error || !event.data.versions || !event.data.comparison) throw new Error(event.data.error || "Analysis failed.");
          setSaving(true);
          await saveAnalysis(event.data.versions, event.data.comparison);
          router.push("/demo/changes/" + event.data.comparison.id);
        } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save analysis."); }
        finally { inFlight.current = false; setSaving(false); setBusy(false); }
      };
      instance.onerror = () => { window.clearTimeout(watchdog.current); instance.terminate(); worker.current = null; inFlight.current = false; setBusy(false); setError("Analysis could not run. Please retry."); };
    } catch { setError("Could not read the specifications."); inFlight.current = false; setBusy(false); }
  }
  const sample = useCallback(async () => {
    if (busy || !ready) return;
    setBusy(true); setError("");
    try {
      const version = await registerPaymentsExample();
      await graphCommand({ type: "example", graph: paymentGraph(version) });
      router.push("/demo/changes/contractgraph-demo-payments-comparison");
    } catch { setError("The fictional sample could not be saved. Check browser storage and retry."); }
    finally { setBusy(false); }
  }, [busy, ready, registerPaymentsExample, router]);
  useEffect(() => {
    if (autoSample && ready && !startedSample.current) {
      startedSample.current = true;
      void sample();
    }
  }, [autoSample, ready, sample]);
  return <>
    <div className="page-heading"><div><span className="eyebrow">Local workspace</span><h1>Analyze API changes</h1>
      <p>Compare two OpenAPI 3.0 or 3.1 specifications. Files stay in this browser.</p></div></div>
    <div className="analysis-steps" aria-label="Analysis workflow">Upload <span>→</span> Compare <span>→</span> Explore impact <span>→</span> Generate tests</div>
    <section className="panel guided-panel" onDragOver={event => { event.preventDefault(); }} onDrop={event => { event.preventDefault(); }}>
      <h2>Choose specifications</h2><p>Upload JSON or YAML files up to 5 MB each.</p>
      <label className="field analysis-api-choice">API identity
        <select value={apiId} disabled={busy} onChange={event => setApiId(event.target.value)}>
          <option value="">New API</option>
          {catalog.apis.filter(api => !api.demonstration).map(api => <option key={api.id} value={api.id}>{api.name} · {api.version}</option>)}
        </select>
        <small>Choose an existing API to keep its version history and registered dependencies. Field-level relationships still require review for new versions.</small>
      </label>
      <div className="upload-grid">{([{ label: "Original specification", hint: "Current or previous API version", file: original, setter: setOriginal },
        { label: "Updated specification", hint: "New or proposed API version", file: updated, setter: setUpdated }]).map(({ label, hint, file, setter }) =>
        <div className="upload-card" key={label} onDragOver={event => event.preventDefault()} onDrop={event => {
          event.preventDefault(); if (!busy) choose(event.dataTransfer.files[0], setter);
        }}><strong>{label}</strong><span>{hint}</span>
          {file && <div className="selected-file"><FileCode2 size={18}/><span>{file.name}<small>{(file.size / 1024).toFixed(1)} KB · Selected</small></span></div>}
          {file && (() => {
            const preview = label === "Original specification" ? originalPreview : updatedPreview;
            const version = preview?.version;
            return <div className="spec-metadata" role="status">
              {preview?.error ? <span className="metadata-error" role="alert">Invalid specification. {preview.error} Replace this file to continue.</span> : version ? <>
                <strong>{version.title} · {version.version}</strong>
                <span>OpenAPI {version.openapi} · {countLabel(version.contract.facts.filter(f => f.kind === "endpoint").length, "endpoint")} · {countLabel(version.contract.facts.filter(f => f.kind === "operation").length, "operation")}</span>
                <span>Valid</span></> : <span>{preview?.state || "Reading"} specification…</span>}
            </div>;
          })()}
          <label className="file-browse"><Upload size={16}/>{file ? "Replace file" : "Browse or drop a file"}
            <input aria-label={label} type="file" accept=".json,.yaml,.yml" disabled={busy} onChange={event => {
              if (event.target.files?.[0]) choose(event.target.files[0], setter);
              event.target.value = "";
            }} /></label>
          {file && <button className="text-link" disabled={busy} onClick={() => choose(undefined, setter)}>Remove file</button>}
        </div>)}</div>
      <button className="button secondary" disabled={busy || (!original && !updated)} onClick={() => {
        setOriginal(updated); setUpdated(original); setError("");
      }}><ArrowLeftRight size={15}/> Swap specifications</button>
      {(error || storageError) && <p className="error-banner" role="alert">{error || storageError}</p>}
      <div className="action-group"><button className="button primary" disabled={!ready || busy || !originalPreview?.version || !updatedPreview?.version} onClick={() => void analyze()}>
        {busy ? "Analyzing…" : "Compare specifications"}</button>
      {busy && !saving && <button className="button secondary" onClick={cancel}>Cancel analysis</button>}
        <button className="button secondary" disabled={!ready || busy} onClick={() => void sample()}>Try with sample APIs</button></div>
      {(!originalPreview?.version || !updatedPreview?.version) && <p className="form-note">Select two valid specifications to compare them.</p>}
    </section>
    <p className="form-note">Analysis and normalized contracts are saved in browser storage. Clearing browser data removes them. <Link href="/demo/settings">Manage local data</Link></p>
    <Link className="text-link" href="/demo/changes">Open saved comparisons</Link>
  </>;
}
