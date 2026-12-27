"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Dialog } from "@/components/dialog";
import { intelligenceStore, regressionStore } from "@/data/intelligence-store";
import { useDependencyGraph } from "@/features/dependencies/use-graph";
import type { Comparison, SpecVersion } from "@/domain/openapi/types";
import type { RegressionTestPlan, TestExport } from "@/domain/regression/model";
import { expectationsFor, generatePlan, isOutdated } from "@/domain/regression/planner";
import { exportPlan, safeArchive } from "@/domain/regression/export";
import { analyzeImpact } from "@/domain/dependencies/impact";

function download(content: BlobPart, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a"); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ExportDialog({ plan, close }: { plan: RegressionTestPlan; close: () => void }) {
  const bundle = useMemo(() => exportPlan(plan), [plan]);
  const [path, setPath] = useState(bundle.files[0].path);
  const file = bundle.files.find((f) => f.path === path);
  function zip() {
    const bytes = safeArchive(bundle.files);
    download(new Uint8Array(bytes).buffer, "contractgraph-regression.zip", "application/zip");
  }
  return <Dialog title="Export preview" description="Review the sanitized package. Nothing is uploaded." onClose={close}>
    <label className="field">Package file<select value={path} onChange={(e) => setPath(e.target.value)}>
      {bundle.files.map((f) => <option key={f.path}>{f.path}</option>)}</select></label>
    <pre className="report-preview">{file?.content}</pre>
    <div className="dialog-actions"><button className="button secondary" onClick={() => file && download(file.content, file.path, "text/plain")}>Download file</button>
      <button className="button primary" onClick={zip}>Download ZIP</button></div>
  </Dialog>;
}

export function PlanBuilder({ comparison, versions, close, saved, initial }: {
  comparison: Comparison; versions: SpecVersion[]; close: () => void; saved: (plan: RegressionTestPlan) => void; initial?: string;
}) {
  const { graph, loading, error: graphError } = useDependencyGraph();
  const [selected, setSelected] = useState(() => new Set(comparison.changes.filter((c) => !initial || c.id === initial).map((c) => c.id)));
  const [consumers, setConsumers] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const expectations = useMemo(() => expectationsFor(graph, comparison), [graph, comparison]);
  const preview = useMemo(() => {
    const original = versions.find(v => v.id === comparison.fromId);
    const proposed = versions.find(v => v.id === comparison.toId);
    if (!original || !proposed) return undefined;
    return generatePlan({ comparison, original, proposed, graph, selected: [...selected],
      consumers: expectations.filter(e => consumers.has(e.id)), id: "preview", createdAt: comparison.createdAt }).plan;
  }, [versions, comparison, graph, selected, expectations, consumers]);
  async function generate() {
    const original = versions.find((v) => v.id === comparison.fromId);
    const proposed = versions.find((v) => v.id === comparison.toId);
    if (!original || !proposed) { setError("The source versions are unavailable."); return; }
    setBusy(true);
    try {
      const { plan } = generatePlan({ comparison, original, proposed, graph, selected: [...selected],
        consumers: expectations.filter((e) => consumers.has(e.id)), id: crypto.randomUUID(),
        createdAt: new Date().toISOString(), demonstration: Boolean(original.demonstration && proposed.demonstration) });
      await regressionStore.save(plan); saved(plan); close();
    } catch { setError("The plan could not be saved. Check browser storage and retry."); }
    finally { setBusy(false); }
  }
  function toggle(set: Set<string>, id: string) { const next = new Set(set); if (next.has(id)) next.delete(id); else next.add(id); return next; }
  return <Dialog title="Generate test plan" description="Select findings and explicitly confirm consumer expectations for this plan." onClose={close}>
    <fieldset className="plan-options"><legend>Contract findings</legend>
      {comparison.changes.map((c) => <label key={c.id}><input type="checkbox" checked={selected.has(c.id)} onChange={() => setSelected(toggle(selected, c.id))} />
        <span>{c.method.toUpperCase()} {c.path} · {c.explanation}</span></label>)}</fieldset>
    <fieldset className="plan-options"><legend>Consumer expectations</legend>
      <p className="muted">Select a registered field dependency only if the consumer requires that field.</p>
      {expectations.length ? expectations.map((e) => <label key={e.id}><input type="checkbox" checked={consumers.has(e.id)} onChange={() => setConsumers(toggle(consumers, e.id))} />
        <span>{graph.nodes.find((n) => n.id === e.serviceId)?.label || "Consumer"} · {graph.edges.find((edge) => edge.id === e.dependencyId)?.location?.pointer}</span></label>) :
        <p className="muted">No confirmed field dependencies available.</p>}</fieldset>
    {preview && <p role="status">{preview.coverage.generated} findings eligible for generated checks · {preview.coverage.manual} require manual review. The ZIP contains TypeScript tests, fixtures and run instructions.</p>}
    {(error || graphError) && <p role="alert" className="error-banner">{error || graphError}</p>}
    <div className="dialog-actions"><button className="button secondary" onClick={close}>Cancel</button>
      <button className="button primary" disabled={!selected.size || busy || loading || Boolean(graphError)} onClick={() => void generate()}>Generate plan</button></div>
  </Dialog>;
}

export function RegressionWorkspace({ comparisonId, findingId, dependencyId }: { comparisonId?: string; findingId?: string; dependencyId?: string }) {
  const { graph } = useDependencyGraph();
  const [comparisons, setComparisons] = useState<Comparison[]>([]);
  const [versions, setVersions] = useState<SpecVersion[]>([]);
  const [plans, setPlans] = useState<RegressionTestPlan[]>([]);
  const [selected, setSelected] = useState("");
  const [building, setBuilding] = useState(false);
  const [source, setSource] = useState("");
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [severity, setSeverity] = useState("ALL");
  const [service, setService] = useState("ALL");
  const [scenario, setScenario] = useState("");
  const [preview, setPreview] = useState<"code" | "fixture" | "manual">("code");
  useEffect(() => {
    let active = true;
    void Promise.all([intelligenceStore.comparisons(), intelligenceStore.versions(), regressionStore.list()]).then(([c, v, p]) => {
      if (!active) return;
      setComparisons(c); setVersions(v); setPlans(p);
      if (comparisonId && c.some((item) => item.id === comparisonId)) { setSource(comparisonId); setBuilding(true); }
      setReady(true);
    }).catch(() => { if (active) setError("Local test plans could not be loaded."); });
    return () => { active = false; };
  }, [comparisonId]);
  const plan = plans.find((p) => p.id === selected) || plans[0];
  const current = plan && comparisons.find((c) => c.id === plan.comparisonId);
  const latest = plan && versions.filter((v) => v.apiId === plan.apiId).sort((a, b) => b.importedAt.localeCompare(a.importedAt))[0];
  const cases = plan?.cases.filter((c) => (severity === "ALL" || c.severity === severity) &&
    (service === "ALL" || c.affectedServices.includes(service))) || [];
  const item = cases.find((c) => c.id === scenario) || cases[0];
  const bundle: TestExport | undefined = plan ? exportPlan(plan) : undefined;
  const generated = plan?.cases.filter((c) => c.generationStatus === "GENERATED") || [];
  const index = item ? generated.findIndex((c) => c.id === item.id) : -1;
  const number = String(index + 1).padStart(3, "0");
  const content = item?.generationStatus === "MANUAL_REVIEW_REQUIRED" ? item.limitations.join("\n") :
    bundle?.files.find((f) => f.path === (preview === "fixture" ? "fixture-" + number + ".json" : "scenario-" + number + ".test.ts"))?.content;
  const sourceComparison = comparisons.find((c) => c.id === source);
  const candidates = dependencyId ? comparisons.filter((c) => analyzeImpact(graph, c).some((i) => i.evidence.some((e) => e.id === dependencyId))) : comparisons;
  async function remove() {
    if (!plan) return;
    try { await regressionStore.remove(plan.id); setPlans((old) => old.filter((p) => p.id !== plan.id)); setSelected(""); setDeleting(false); }
    catch { setError("The plan could not be deleted."); }
  }
  return <>
    <div className="page-heading"><div><h1>Regression Tests</h1><p>Plan contract checks and review generated test packages.</p></div>
      <button className="button primary" onClick={() => { setSource(comparisonId || comparisons[0]?.id || ""); setBuilding(true); }} disabled={!comparisons.length}>Generate test plan</button></div>
    {error && <p role="alert" className="error-banner">{error}</p>}
    {!ready && !error && <p role="status">Loading test plans…</p>}
    {dependencyId && <section className="panel plan-picker"><h2>Comparisons for dependency</h2>
      {candidates.length ? candidates.map((c) => <button key={c.id} className="button secondary" onClick={() => { setSource(c.id); setBuilding(true); }}>{c.apiName} · {c.fromVersion} → {c.toVersion}</button>) : <p>No matching comparisons.</p>}</section>}
    <div className="plan-workspace">
      <aside className="panel plan-list"><h2>Test plans</h2>
        {plans.length ? plans.map((p) => <button key={p.id} className="explorer-result" aria-pressed={plan?.id === p.id}
          onClick={() => { setSelected(p.id); setScenario(""); setService("ALL"); setSeverity("ALL"); }}>
          <strong>{comparisons.find((c) => c.id === p.comparisonId)?.apiName || "Historical plan"}</strong>
          <span>{new Date(p.createdAt).toLocaleString()} {p.demonstration ? "· Demo" : ""}</span></button>) : <p className="muted">No saved plans yet.</p>}
      </aside>
      {plan ? <section className="panel plan-detail">
        <div className="panel-heading"><div><h2>Test plan details</h2><p>{current?.apiName || "Historical plan"} · {current?.fromVersion || "Original"} → {current?.toVersion || "Proposed"}</p></div>
          <button className="button secondary" onClick={() => setExporting(true)}>Export preview</button></div>
        {isOutdated(plan, current, latest?.id) && <p className="impact-disclaimer">This historical plan may be outdated. Compare the latest versions before generating a new plan.</p>}
        <div className="plan-actions"><button className="button secondary" disabled={!current} onClick={() => { setSource(plan.comparisonId); setBuilding(true); }}>Regenerate</button>
          <button className="button secondary" onClick={() => setDeleting(true)}>Delete plan</button></div>
        <p className="impact-disclaimer">{plan.coverage.generated}/{plan.coverage.selected} selected findings have generated scenarios ({plan.coverage.percent}%). This measures finding coverage, not source-code coverage or test execution.</p>
        <p className="impact-disclaimer">{plan.coverage.manual} manual · {plan.coverage.excluded} excluded · {plan.coverage.services} affected services · {plan.coverage.cases} generated cases</p>
        <div className="table-toolbar"><label className="field">Severity<select value={severity} onChange={(e) => setSeverity(e.target.value)}><option value="ALL">All</option>{["High","Medium","Low"].map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="field">Affected service<select value={service} onChange={(e) => setService(e.target.value)}><option value="ALL">All</option>
            {[...new Set(plan.cases.flatMap((c) => c.affectedServices))].map((id) => <option key={id} value={id}>{graph.nodes.find((n) => n.id === id)?.label || "Historical consumer"}</option>)}</select></label></div>
        <div className="plan-scenarios"><div>{cases.map((c) => <button className="explorer-result" key={c.id} aria-pressed={item?.id === c.id} onClick={() => { setScenario(c.id); setPreview(c.generationStatus === "GENERATED" ? "code" : "manual"); }}>
          <strong>{c.title}</strong><span>{c.method.toUpperCase()} {c.path}</span><span>{c.severity} · {c.generationStatus === "GENERATED" ? "Generated" : "Manual review"}</span></button>)}</div>
          {item && <div className="scenario-detail"><h3>Scenario</h3><p>{item.expectedBehavior}</p><p><code>{item.location}</code></p>
            <p>{item.ruleId} · {item.direction} · {item.kind}</p><p>{item.limitations.join(" ")}</p>
            {item.generationStatus === "GENERATED" && <div className="plan-actions"><button className="button secondary" onClick={() => setPreview("code")}>Generated code</button>
              <button className="button secondary" onClick={() => setPreview("fixture")}>Fixture preview</button></div>}
            <pre className="report-preview">{item.generationStatus === "MANUAL_REVIEW_REQUIRED" ? item.limitations.join("\n") : content}</pre></div>}
        </div>
      </section> : <section className="panel plan-picker"><h2>Start with a comparison</h2><p className="muted">Open a saved comparison or generate a plan using an existing comparison.</p>
        {comparisons.map((c) => <button key={c.id} className="button secondary" onClick={() => { setSource(c.id); setBuilding(true); }}>{c.apiName} · {c.fromVersion} → {c.toVersion}</button>)}
        {!comparisons.length && <Link className="text-link" href="/demo/apis">Open API registry</Link>}</section>}
    </div>
    {building && (sourceComparison ? <PlanBuilder key={sourceComparison.id} comparison={sourceComparison} versions={versions} initial={source === comparisonId ? findingId : undefined}
      close={() => setBuilding(false)} saved={(p) => { window.history.replaceState(null, "", "/demo/tests"); setPlans((old) => [p, ...old]); setSelected(p.id); setScenario(""); setService("ALL"); setSeverity("ALL"); }} /> :
      <Dialog title="Choose comparison" description="Select a saved comparison to generate a plan." onClose={() => setBuilding(false)}>
        <label className="field">Comparison<select value={source} onChange={(e) => setSource(e.target.value)}><option value="">Choose</option>{comparisons.map((c) => <option key={c.id} value={c.id}>{c.apiName} · {c.fromVersion} → {c.toVersion}</option>)}</select></label>
      </Dialog>)}
    {exporting && plan && <ExportDialog plan={plan} close={() => setExporting(false)} />}
    {deleting && plan && <Dialog title="Delete test plan?" description="This removes only the saved plan from this browser." onClose={() => setDeleting(false)}>
      <div className="dialog-actions"><button className="button secondary" onClick={() => setDeleting(false)}>Cancel</button><button className="button danger" onClick={() => void remove()}>Delete plan</button></div></Dialog>}
  </>;
}
