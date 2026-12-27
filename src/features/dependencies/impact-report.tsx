"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { intelligenceStore } from "@/data/intelligence-store";
import { analyzeImpact, type Impact } from "@/domain/dependencies/impact";
import { apiNodeId } from "@/domain/dependencies/model";
import { countChanges, type Comparison } from "@/domain/openapi/types";
import { CompatibilityBadge } from "@/features/intelligence/comparison-details";
import { useDependencyGraph } from "./use-graph";
import { ImpactExplorer } from "./impact-explorer";

function ImpactItem({ impact, comparison, names }: { impact: Impact; comparison: Comparison; names: Map<string, string> }) {
  return <article className="impact-item">
    <div className="impact-title"><Link className="api-name-link" href={"/demo/dependencies?node=" + encodeURIComponent(impact.node.id)}>{impact.node.label}</Link>
      <span className="node-type-label">{impact.node.type}</span></div>
    <p>{impact.precision === "FIELD" && impact.status === "CONFIRMED" ? "Confirmed dependency affected" : "Potential downstream impact"} · {impact.finding.severity} severity</p>
    <div className="impact-finding"><CompatibilityBadge value={impact.finding.compatibility} />
      <Link className="text-link" href={"/demo/changes/" + comparison.id + "?finding=" + encodeURIComponent(impact.finding.id)}>{impact.finding.explanation} <ArrowRight size={14} /></Link></div>
    <details className="impact-evidence"><summary>Dependency evidence</summary>
      <p>Starting at {names.get(impact.origin) || "the affected API"}</p>
      <ol>{impact.evidence.map((edge) => <li key={edge.id}>
        <Link className="text-link" href={"/demo/dependencies?edge=" + encodeURIComponent(edge.id)}>{names.get(edge.source)} → {names.get(edge.target)}</Link>
        <span> · {edge.status} · {edge.relationship}</span><p>{edge.evidence || "Explicit user confirmation"}</p>
      </li>)}</ol>
    </details>
    <p className="impact-next">Next step {impact.status === "INFERRED" ? "Verify the inferred relationship with the component owner." : "Review the finding and contract usage with the component owner."}</p>
  </article>;
}

export function ImpactReport({ comparisonId, initialFinding }: { comparisonId: string; initialFinding?: string }) {
  const { graph, loading, error: graphError } = useDependencyGraph();
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [loadingComparison, setLoadingComparison] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void intelligenceStore.comparisons().then((items) => { if (active) setComparison(items.find((item) => item.id === comparisonId) || null); })
      .catch(() => { if (active) setError("Comparison could not be loaded."); }).finally(() => { if (active) setLoadingComparison(false); });
    return () => { active = false; };
  }, [comparisonId]);
  const impacts = useMemo(() => comparison ? analyzeImpact(graph, comparison) : [], [graph, comparison]);
  const names = useMemo(() => new Map(graph.nodes.map((node) => [node.id, node.label])), [graph.nodes]);
  if (loading || loadingComparison) return <p role="status">Loading impact analysis…</p>;
  if (error || graphError || !comparison) return <p className="error-banner" role="alert">{error || graphError || "Comparison not found."}</p>;
  const counts = countChanges(comparison.changes);
  const unique = (items: Impact[]) => new Set(items.map((item) => item.node.id)).size;
  const confirmed = impacts.filter((item) => item.status === "CONFIRMED" && item.precision === "FIELD");
  const inferred = impacts.filter((item) => item.status === "INFERRED" || item.precision === "BROAD");
  const covered = new Set(impacts.map((item) => item.finding.id));
  return <>
    <Link className="text-link back-link" href={"/demo/changes/" + comparison.id}><ArrowLeft size={15} /> Version comparison</Link>
    <div className="page-heading"><div><h1>Dependency impact</h1><p>{comparison.apiName} · {comparison.fromVersion} → {comparison.toVersion}</p></div></div>
    <ImpactExplorer graph={graph} comparison={comparison} initialFinding={initialFinding} />
    <section className="panel impact-overview">
      <div className="panel-heading"><div><h2>Comparison summary</h2><p>{counts.breaking} breaking · {counts.review} review required · {counts.nonBreaking} non-breaking</p></div>
        <Link className="text-link" href={"/demo/dependencies?node=" + encodeURIComponent(apiNodeId(comparison.apiId))}>View API in graph <ArrowRight size={15} /></Link></div>
      <div className="impact-stats">
        {[["Affected nodes", unique(impacts)], ["Field-matched dependencies", unique(confirmed)], ["Potential impacts", unique(inferred)],
          ["Services", unique(impacts.filter((item) => item.node.type === "SERVICE"))],
          ["Workflows", unique(impacts.filter((item) => item.node.type === "WORKFLOW"))]].map(([label, value]) =>
          <div key={label}><strong>{value}</strong><span>{label}</span></div>)}
      </div>
      <p className="impact-disclaimer">A confirmed dependency indicates a recorded relationship. Operational effects still require verification. A node can appear in both groups for different findings.</p>
    </section>
    {([{ title: "Field-matched dependencies", items: confirmed }, { title: "Potential downstream impact", items: inferred }]).map((group) =>
      <section className="panel impact-group" key={group.title}><div className="panel-heading"><h2>{group.title}</h2></div>
        {group.items.length ? group.items.map((item) => <ImpactItem key={item.node.id + ":" + item.finding.id} impact={item} comparison={comparison} names={names} />) :
          <div className="empty-inline"><strong>No known dependency found</strong><p>Review the dependency map for missing relationships.</p></div>}
      </section>)}
    {comparison.changes.some((finding) => !covered.has(finding.id)) && <section className="panel impact-group">
      <div className="panel-heading"><div><h2>Findings without known downstream dependencies</h2><p>Requires verification if the map is incomplete.</p></div></div>
      {comparison.changes.filter((finding) => !covered.has(finding.id)).map((finding) =>
        <div className="impact-item" key={finding.id}><CompatibilityBadge value={finding.compatibility} />
          <Link className="text-link" href={"/demo/changes/" + comparison.id + "?finding=" + encodeURIComponent(finding.id)}>{finding.explanation} <ArrowRight size={14} /></Link></div>)}
    </section>}
  </>;
}
