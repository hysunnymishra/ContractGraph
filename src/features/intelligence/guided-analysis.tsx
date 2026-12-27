"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/features/catalog/workspace-provider";
import { graphCommand } from "@/data/dependency-store";
import { paymentGraph } from "@/data/payments-demo";
import type { Comparison, SpecVersion } from "@/domain/openapi/types";

const maxBytes = 5_000_000;
export function GuidedAnalysis({ autoSample = false }: { autoSample?: boolean }) {
  const router = useRouter();
  const { saveAnalysis, registerPaymentsExample, ready, error: storageError } = useWorkspace();
  const [original, setOriginal] = useState<File>();
  const [updated, setUpdated] = useState<File>();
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
    if (file && (!/\.(json|ya?ml)$/i.test(file.name) || file.size > maxBytes)) {
      setError("Choose a JSON or YAML file up to 5 MB."); return;
    }
    setter(file);
  }
  async function analyze() {
    if (!original || !updated || inFlight.current || !ready) return;
    inFlight.current = true;
    const token = ++operation.current;
    setBusy(true); setError("");
    try {
      const [a, b] = await Promise.all([original.text(), updated.text()]);
      if (operation.current !== token) return;
      let instance: Worker;
      try { instance = new Worker(new URL("../../domain/openapi/analysis-worker.ts", import.meta.url)); }
      catch { setError("The analysis worker could not start. Reload and retry."); inFlight.current = false; setBusy(false); return; }
      worker.current = instance;
      const payload = { apiId: crypto.randomUUID(), original: { text: a, name: original.name }, updated: { text: b, name: updated.name } };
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
    <section className="panel guided-panel">
      <h2>Choose specifications</h2><p>Upload JSON or YAML files up to 5 MB each.</p>
      <div className="upload-grid">{([{ label: "Original specification", file: original, setter: setOriginal },
        { label: "Updated specification", file: updated, setter: setUpdated }]).map(({ label, file, setter }) =>
        <label className="upload-card" key={label}><strong>{label}</strong><span>{file?.name || "Choose a JSON or YAML file"}</span>
          <input type="file" accept=".json,.yaml,.yml" disabled={busy} onChange={event => choose(event.target.files?.[0], setter)} /></label>)}</div>
      {(error || storageError) && <p className="error-banner" role="alert">{error || storageError}</p>}
      <div className="action-group"><button className="button primary" disabled={!ready || busy || !original || !updated} onClick={() => void analyze()}>
        {busy ? "Analyzing…" : "Compare specifications"}</button>
      {busy && !saving && <button className="button secondary" onClick={cancel}>Cancel analysis</button>}
        <button className="button secondary" disabled={!ready || busy} onClick={() => void sample()}>Try with sample APIs</button></div>
    </section>
    <p className="form-note">Analysis and normalized contracts are saved in browser storage. Clearing browser data removes them. <Link href="/demo/settings">Manage local data</Link></p>
    <Link className="text-link" href="/demo/changes">Open saved comparisons</Link>
  </>;
}
