"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { intelligenceStore } from "@/data/intelligence-store";
import { countChanges, type Change, type Comparison, type Compatibility } from "@/domain/openapi/types";
import { formatTimestamp } from "@/components/view-parts";

const labels: Record<Compatibility, string> = {
  BREAKING: "Breaking", REVIEW_REQUIRED: "Review required", NON_BREAKING: "Non-breaking",
};
export function CompatibilityBadge({ value }: { value: Compatibility }) {
  return <span className={"compat-badge " + value.toLowerCase()}>{labels[value]}</span>;
}
function ChangeEvidence({ change, selected, comparisonId }: { change: Change; selected: boolean; comparisonId: string }) {
  return <details className="change-evidence" open={selected || undefined}>
    <summary><span className="change-summary"><CompatibilityBadge value={change.compatibility} />
      <strong>{change.explanation}</strong><small>{change.method.toUpperCase()} {change.path}</small></span><ChevronDown size={17} /></summary>
    <div className="evidence-body">
      <div className="evidence-meta"><span>Rule <code>{change.ruleId}</code></span><span>Severity <strong>{change.severity}</strong></span><span>Category <strong>{change.category}</strong></span></div>
      <p className="pointer">Location <code>{change.location}</code></p>
      <div className="evidence-values">{[{ label: "Original", value: change.oldValue }, { label: "Updated", value: change.newValue }].map((item) =>
        <div key={item.label}><strong>{item.label}</strong><pre>{JSON.stringify(item.value, null, 2)}</pre></div>)}</div>
      <Link className="text-link" href={"/demo/tests?comparison=" + encodeURIComponent(comparisonId) + "&finding=" + encodeURIComponent(change.id)}>Generate regression tests</Link>
      <Link className="text-link" href={"/demo/changes/" + encodeURIComponent(comparisonId) + "/impact?finding=" + encodeURIComponent(change.id)}>Explore this finding’s impact</Link>
    </div>
  </details>;
}
export function ComparisonDetails({ comparisonId, selectedFinding }: { comparisonId: string; selectedFinding?: string }) {
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [compatibility, setCompatibility] = useState("All classifications");
  const [severity, setSeverity] = useState("All severities");
  const [operation, setOperation] = useState("All operations");
  useEffect(() => {
    let active = true;
    void intelligenceStore.comparisons().then((records) => {
      if (active) setComparison(records.find((item) => item.id === comparisonId) || null);
    }).catch(() => { if (active) setError("Comparison history could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [comparisonId]);
  if (loading) return <p role="status">Loading comparison…</p>;
  if (error || !comparison) return <p className="error-banner" role="alert">{error || "Comparison not found in this browser."}</p>;
  const counts = countChanges(comparison.changes);
  const operations = [...new Set(comparison.changes.map((item) => (item.method.toUpperCase() + " " + item.path).trim()))].sort();
  const filtered = comparison.changes.filter((item) =>
    (compatibility === "All classifications" || item.compatibility === compatibility) &&
    (severity === "All severities" || item.severity === severity) &&
    (operation === "All operations" || (item.method.toUpperCase() + " " + item.path).trim() === operation));
  return <>
    <Link href="/demo/changes" className="text-link back-link"><ArrowLeft size={15} /> Change history</Link>
    <div className="page-heading"><div><h1>Version comparison</h1><p>{comparison.apiName} · {comparison.fromVersion} → {comparison.toVersion} · {formatTimestamp(comparison.createdAt)}</p></div>
      <div className="action-group"><Link className="button secondary" href={"/demo/tests?comparison=" + encodeURIComponent(comparison.id)}>Generate regression tests</Link><Link className="button primary" href={"/demo/changes/" + comparison.id + "/impact"}>Analyze impact</Link></div></div>
    <div className="comparison-summary">
      {([{ label: "Breaking", count: counts.breaking, value: "BREAKING" }, { label: "Review required", count: counts.review, value: "REVIEW_REQUIRED" },
        { label: "Non-breaking", count: counts.nonBreaking, value: "NON_BREAKING" }] as const).map((item) =>
        <div className="metric-card" key={item.value}><CompatibilityBadge value={item.value} /><div className="metric-value">{item.count}</div><div className="metric-note">{item.label} changes</div></div>)}
    </div>
    {Boolean(comparison.warnings?.length) && <details className="panel review-notes">
      <summary>Schema review notes ({comparison.warnings?.length})</summary>
      <ul>{comparison.warnings?.map((warning) => <li key={warning}>{warning}</li>)}</ul>
    </details>}
    <section className="panel">
      <div className="panel-heading"><div><h2>Change evidence</h2><p>Expand a change to inspect its location, rule and values.</p></div></div>
      <div className="table-toolbar">
        <label className="select-field"><select aria-label="Filter by compatibility" value={compatibility} onChange={(event) => setCompatibility(event.target.value)}>
          <option>All classifications</option><option value="BREAKING">Breaking</option><option value="REVIEW_REQUIRED">Review required</option><option value="NON_BREAKING">Non-breaking</option>
        </select></label>
        <label className="select-field"><select aria-label="Filter by severity" value={severity} onChange={(event) => setSeverity(event.target.value)}>
          {["All severities", "High", "Medium", "Low"].map((value) => <option key={value}>{value}</option>)}
        </select></label>
        <label className="select-field"><select aria-label="Affected operation" value={operation} onChange={(event) => setOperation(event.target.value)}>
          <option>All operations</option>{operations.map((value) => <option key={value}>{value}</option>)}
        </select></label>
      </div>
      {filtered.length ? filtered.map((change) => <ChangeEvidence key={change.id} change={change} comparisonId={comparisonId} selected={change.id === selectedFinding} />) :
        <div className="empty-inline"><strong>{comparison.changes.length ? "No matching changes" : "No contract changes detected"}</strong></div>}
    </section>
    <div className="detail-footer"><Link className="text-link" href={"/demo/apis/" + encodeURIComponent(comparison.apiId)}>View API versions</Link></div>
  </>;
}
