"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Dialog } from "@/components/dialog";
import { evidenceValue } from "@/domain/openapi/evidence-presentation";
import { analyzeImpact, type Impact } from "@/domain/dependencies/impact";
import { criticalities, type DependencyGraph } from "@/domain/dependencies/model";
import { createImpactReport, recommendations, reportMarkdown } from "@/domain/dependencies/report";
import type { Comparison } from "@/domain/openapi/types";
import { CompatibilityBadge } from "@/features/intelligence/comparison-details";

function ExportPreview({ graph, comparison, simulated, close }: { graph: DependencyGraph; comparison: Comparison; simulated: boolean; close: () => void }) {
  const [format, setFormat] = useState<"json" | "md">("json");
  const report = useMemo(() => createImpactReport(graph, comparison, simulated), [graph, comparison, simulated]);
  const content = format === "json" ? JSON.stringify(report, null, 2) : reportMarkdown(report);
  function download() {
    const url = URL.createObjectURL(new Blob([content], { type: format === "json" ? "application/json" : "text/markdown" }));
    const link = document.createElement("a"); link.href = url; link.download = "contractgraph-impact." + format; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <Dialog title="Export preview" description="Review the sanitized report before sharing. Free-form evidence and raw contracts are excluded." onClose={close}>
    <label className="field">Format<select value={format} onChange={(event) => setFormat(event.target.value === "md" ? "md" : "json")}>
      <option value="json">JSON</option><option value="md">Markdown</option></select></label>
    <pre className="report-preview">{content}</pre>
    <div className="dialog-actions"><button className="button secondary" onClick={close}>Close</button><button className="button primary" onClick={download}>Download report</button></div>
  </Dialog>;
}

function ImpactEntry({ impact, graph }: { impact: Impact; graph: DependencyGraph }) {
  const names = new Map(graph.nodes.map((node) => [node.id, node.label]));
  const highlight = impact.evidence.map((edge) => edge.id).join(",");
  return <article className="impact-item">
    <div className="impact-title"><strong>{impact.node.label}</strong><span className="node-type-label">{impact.node.type}</span></div>
    <p>{impact.direct ? "Direct" : "Indirect"} · {impact.status} evidence · {impact.precision === "FIELD" ? "Field match" : "Broad dependency, potential impact"}</p>
    <p>Owner · {impact.node.owner || "Unassigned"} · Criticality · {impact.node.criticality || "UNSPECIFIED"}</p>
    <details className="impact-evidence"><summary>Dependency evidence</summary>
      <ol>{impact.evidence.map((edge) => <li key={edge.id}>
        <Link className="text-link" href={"/demo/dependencies?edge=" + encodeURIComponent(edge.id)}>{names.get(edge.source)} → {names.get(edge.target)}</Link>
        <Link className="text-link" href={"/demo/tests?dependency=" + encodeURIComponent(edge.id)}> Plan tests</Link><span> · {edge.status} · {edge.relationship}</span><p>{edge.evidence || "Explicit user confirmation"}</p>
      </li>)}</ol>
      {impact.alternatives.length > 0 && <p>Alternative route · {impact.alternatives[0].map((edge) => names.get(edge.target)).join(" → ")}</p>}
    </details>
    <Link className="text-link" href={"/demo/dependencies?highlight=" + encodeURIComponent(highlight) + "&node=" + encodeURIComponent(impact.node.id)}>Highlight graph path</Link>
  </article>;
}

const mobileQuery = "(max-width: 900px)";
function subscribeMobile(listener: () => void) {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}
const mobileSnapshot = () => window.matchMedia(mobileQuery).matches;

export function ImpactExplorer({ graph, comparison, simulated = false, initialFinding, onFindingChange }: { graph: DependencyGraph; comparison: Comparison; simulated?: boolean; initialFinding?: string; onFindingChange?: (id: string) => void }) {
  const [findingId, setFindingId] = useState(comparison.changes.find((item) => item.id === initialFinding)?.id || comparison.changes[0]?.id || "");
  const [criticality, setCriticality] = useState("ALL");
  const [distance, setDistance] = useState("ALL");
  const [evidence, setEvidence] = useState("ALL");
  const [selected, setSelected] = useState("");
  const [drawer, setDrawer] = useState(false);
  const drawerTrigger = useRef<HTMLButtonElement>(null);
  function closeDrawer() {
    setDrawer(false);
    requestAnimationFrame(() => drawerTrigger.current?.focus());
  }
  const mobile = useSyncExternalStore(subscribeMobile, mobileSnapshot, () => false);
  const [exporting, setExporting] = useState(false);
  const impacts = useMemo(() => analyzeImpact(graph, comparison), [graph, comparison]);
  const finding = comparison.changes.find((item) => item.id === findingId);
  const matches = impacts.filter((item) => item.finding.id === findingId);
  const visible = matches.filter((item) => (criticality === "ALL" || (item.node.criticality || "UNSPECIFIED") === criticality) &&
    (distance === "ALL" || (distance === "DIRECT") === item.direct) && (evidence === "ALL" || item.status === evidence));
  const inspected = visible.find((item) => item.node.id === selected) || visible[0];
  const uncovered = comparison.changes.filter((change) => !impacts.some((item) => item.finding.id === change.id)).length;
  const directCount = new Set(matches.filter(i => i.direct).map(i => i.node.id)).size;
  const indirectCount = new Set(matches.filter(i => !i.direct).map(i => i.node.id)).size;
  const high = new Set(impacts.filter((item) => ["HIGH", "CRITICAL"].includes(item.node.criticality || "")).map((item) => item.node.id)).size;
  return <section className="panel explorer-panel">
    <div className="panel-heading"><div><h2>{simulated ? "Simulated impact" : "Impact Explorer"}</h2>
      <p>{simulated ? "Read-only preview. No contract or graph changes are saved." : "Explore recorded dependencies for each contract finding."}</p></div>
      <button className="button secondary" onClick={() => setExporting(true)}>Export preview</button></div>
    <p className="impact-disclaimer">{uncovered} {uncovered === 1 ? "finding" : "findings"} without known downstream matches · {high} high or critical {high === 1 ? "component" : "components"} to review. Recorded dependencies do not prove runtime failure.</p>
    {comparison.changes.length ? <>
      <label className="field">Schema finding<select value={findingId} onChange={(event) => { setFindingId(event.target.value); onFindingChange?.(event.target.value); }}>
        {comparison.changes.map((item) => <option key={item.id} value={item.id}>{item.method.toUpperCase()} {item.path} · {item.explanation}</option>)}</select></label>
      {finding && <div className="impact-item"><CompatibilityBadge value={finding.compatibility} />
        <h3>What changed</h3><p>{finding.method.toUpperCase()} {finding.path} · {finding.explanation}</p>
        <div className="explorer-values"><div><strong>Original</strong><p>{evidenceValue(finding, "original")}</p></div>
          <div><strong>Updated</strong><p>{evidenceValue(finding, "updated")}</p></div></div>
        <details><summary>Technical evidence</summary><p><code>{finding.location}</code> · {finding.ruleId}</p>
          <pre>{JSON.stringify({ original: finding.oldValue, updated: finding.newValue }, null, 2)}</pre></details>
        <h3>Why it matters</h3><p>{finding.explanation}</p>
        {!simulated && <Link className="text-link" href={"/demo/changes/" + comparison.id + "?finding=" + encodeURIComponent(finding.id)}>Open original finding</Link>}
        {!simulated && <Link className="text-link" href={"/demo/tests?comparison=" + encodeURIComponent(comparison.id) + "&finding=" + encodeURIComponent(finding.id)}>Generate regression tests</Link>}
        <strong>Suggested validation</strong><ul>{recommendations(finding).map((action) => <li key={action}>{action}</li>)}</ul>
      </div>}
      <div className="impact-summary" role="status">
        <strong>{matches.length} potentially affected {matches.length === 1 ? "component" : "components"}</strong>
        <p>{directCount} direct · {indirectCount} indirect</p>
        {matches.map(item => <p key={item.node.id}>{item.node.label} · {item.status} · {item.direct ? "Direct" : "Indirect"}</p>)}
        {!matches.length && <p>Downstream impact is unknown for this finding.</p>}
      </div>
      <div className="explorer-filters">
        <label className="field">Criticality<select value={criticality} onChange={(event) => setCriticality(event.target.value)}>
          <option value="ALL">All</option>{criticalities.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="field">Impact distance<select value={distance} onChange={(event) => setDistance(event.target.value)}>
          <option value="ALL">All</option><option value="DIRECT">Direct</option><option value="INDIRECT">Indirect</option></select></label>
        <label className="field">Dependency evidence<select value={evidence} onChange={(event) => setEvidence(event.target.value)}>
          <option value="ALL">All</option><option value="CONFIRMED">Confirmed</option><option value="INFERRED">Inferred</option></select></label>
      </div>
      <div className="explorer-workspace">
        <div className="explorer-results">
          {visible.length ? visible.map((item) => <button className="explorer-result" key={item.node.id}
            aria-pressed={inspected?.node.id === item.node.id} onClick={(event) => { setSelected(item.node.id); if (mobile) { drawerTrigger.current = event.currentTarget; setDrawer(true); } }}>
            <strong>{item.node.label}</strong><span>{item.node.type} · {item.direct ? "Direct" : "Indirect"} · {item.node.criticality || "UNSPECIFIED"}</span>
          </button>) : <p className="empty-inline">{matches.length ? "Filters exclude the registered results. Reset filters to see them." : "Downstream impact is unknown. Register a consumer to trace potential impact."}</p>}
          {!visible.length && matches.length > 0 && <button className="button secondary" onClick={() => { setCriticality("ALL"); setDistance("ALL"); setEvidence("ALL"); }}>Reset filters</button>}
        </div>
        {inspected && !mobile && <aside className="explorer-inspector" aria-label="Impact details">
          <h3>Impact details</h3><ImpactEntry impact={inspected} graph={graph} />
        </aside>}
        {inspected && mobile && drawer && <Dialog title="Impact details" description="Inspect the recorded dependency and its evidence."
          className="dialog-drawer" onClose={closeDrawer}>
          <ImpactEntry impact={inspected} graph={graph} />
        </Dialog>}
      </div>
    </> : <p className="empty-inline">No contract changes detected.</p>}
    {exporting && <ExportPreview graph={graph} comparison={comparison} simulated={simulated} close={() => setExporting(false)} />}
  </section>;
}
