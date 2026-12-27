"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { intelligenceStore, regressionStore } from "@/data/intelligence-store";
import { useDependencyGraph } from "@/features/dependencies/use-graph";
import { ImpactExplorer } from "@/features/dependencies/impact-explorer";
import { EdgeDialog, NodeDialog } from "@/features/dependencies/graph-dialogs";
import { PlanBuilder } from "@/features/regression/workspace";
import { exportPlan, safeArchive } from "@/domain/regression/export";
import { createImpactReport } from "@/domain/dependencies/report";
import type { Comparison, SpecVersion } from "@/domain/openapi/types";
import type { RegressionTestPlan } from "@/domain/regression/model";
import { apiNodeId } from "@/domain/dependencies/model";

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function AnalysisTools({ comparison, tab, initialFinding, onFindingChange }: { comparison: Comparison; tab: string; initialFinding?: string; onFindingChange: (id: string) => void }) {
  const { graph, loading, error, run } = useDependencyGraph();
  const [dialog, setDialog] = useState<"node" | "edge" | "plan" | null>(null);
  const [versions, setVersions] = useState<SpecVersion[]>([]);
  const [plans, setPlans] = useState<RegressionTestPlan[]>([]);
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    let active = true;
    void Promise.all([intelligenceStore.versions(comparison.apiId), regressionStore.list()]).then(([v, p]) => {
      if (active) { setVersions(v); setPlans(p.filter(item => item.comparisonId === comparison.id)); }
    }).catch(() => { if (active) setLoadError("Local analysis data could not be loaded."); });
    return () => { active = false; };
  }, [comparison.apiId, comparison.id]);
  function zip(plan: RegressionTestPlan) {
    const bytes = safeArchive(exportPlan(plan).files);
    download(new Blob([new Uint8Array(bytes).buffer], { type: "application/zip" }), "contractgraph-regression.zip");
  }
  if (loading) return <p role="status">Loading dependencies…</p>;
  if (error || loadError) return <p role="alert" className="error-banner">{error || loadError}</p>;
  return <section className="panel guided-panel">
    {tab === "Affected dependencies" && <>
      <h2>Register consumer relationships</h2><p>Field matches and broad relationships indicate potential impact. Inferred and transitive paths need verification.</p>
      <div className="action-group"><button className="button secondary" onClick={() => setDialog("node")}>Add component</button>
        <button className="button secondary" onClick={() => setDialog("edge")}>Register dependency</button>
        <Link className="text-link" href={"/demo/dependencies?node=" + encodeURIComponent(apiNodeId(comparison.apiId))}>Open graph editor</Link></div>
      <ImpactExplorer graph={graph} comparison={comparison} initialFinding={initialFinding} onFindingChange={onFindingChange} />
    </>}
    {tab === "Regression tests" && <><h2>Regression tests</h2><p>Generate offline checks from the original consumer expectations. Review manual cases separately.</p>
      <button className="button primary" disabled={!versions.length || !comparison.changes.length} onClick={() => setDialog("plan")}>Generate test plan</button>
      {plans.map(plan => <p key={plan.id}>Plan · {plan.coverage.generated} generated, {plan.coverage.manual} manual <button className="button secondary" onClick={() => zip(plan)}>Download ZIP</button></p>)}
    </>}
    {tab === "Export" && <><h2>Export analysis</h2><p>Review downloaded data before sharing. The comparison includes schema evidence from your files.</p>
      <div className="action-group"><button className="button secondary" onClick={() => download(new Blob([JSON.stringify(comparison, null, 2)], { type: "application/json" }), "contractgraph-comparison.json")}>Download comparison JSON</button>
        <button className="button secondary" onClick={() => download(new Blob([JSON.stringify(createImpactReport(graph, comparison, false), null, 2)], { type: "application/json" }), "contractgraph-impact.json")}>Download impact JSON</button></div>
      {plans.length ? plans.map(plan => <p key={plan.id}><button className="button secondary" onClick={() => zip(plan)}>Download test package</button></p>) : <p>Generate a regression plan to export its test package.</p>}
    </>}
    {dialog === "node" && <NodeDialog run={run} close={() => setDialog(null)} />}
    {dialog === "edge" && <EdgeDialog graph={graph} run={run} close={() => setDialog(null)} />}
    {dialog === "plan" && <PlanBuilder comparison={comparison} versions={versions} close={() => setDialog(null)}
      initial={initialFinding} saved={plan => setPlans(old => [plan, ...old])} />}
  </section>;
}
