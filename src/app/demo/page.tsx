"use client";

import { Activity, AlertTriangle, ArrowUpRight, Boxes, GitBranch, Layers3, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useWorkspace } from "@/features/catalog/workspace-provider";
import { PageHeading, TextLink, formatTimestamp } from "@/components/view-parts";
import { intelligenceStore } from "@/data/intelligence-store";
import { countChanges, type Comparison } from "@/domain/openapi/types";

export default function Dashboard() {
  const { catalog, setModal } = useWorkspace();
  const [comparisons, setComparisons] = useState<Comparison[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void intelligenceStore.comparisons().then(items => {
      if (active) setComparisons(items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    }).catch(() => { if (active) setError("Comparison history could not be loaded."); });
    return () => { active = false; };
  }, [catalog]);
  const latest = new Map<string, Comparison>();
  for (const comparison of comparisons) if (!latest.has(comparison.apiId)) latest.set(comparison.apiId, comparison);
  const current = catalog.apis.flatMap(api => {
    const comparison = latest.get(api.id);
    return comparison ? [comparison] : [];
  });
  const breaking = current.reduce((sum, c) => sum + countChanges(c.changes).breaking, 0);
  const changed = current.filter(c => c.changes.length).length;
  const firstBreaking = current.find(c => countChanges(c.changes).breaking > 0);
  const stats = { total: catalog.apis.length, changed, breaking,
    attention: current.filter(c => countChanges(c.changes).breaking > 0).length,
    warning: current.filter(c => !countChanges(c.changes).breaking && (countChanges(c.changes).review > 0 || Boolean(c.warnings?.length))).length,
    healthy: current.filter(c => !countChanges(c.changes).breaking && !countChanges(c.changes).review && !c.warnings?.length).length,
    unassessed: catalog.apis.filter(api => !latest.has(api.id)).length };
  const metrics = [
    { label: "Registered APIs", value: stats.total, note: "Across your workspace", icon: Layers3, color: "indigo" },
    { label: "APIs with changes", value: stats.changed, note: "Latest saved comparisons", icon: RefreshCw, color: "blue" },
    { label: "Breaking changes", value: stats.breaking, note: "Latest saved findings", icon: AlertTriangle, color: "amber" },
  ];
  const health = [
    { label: "No detected issues", value: stats.healthy, color: "healthy" },
    { label: "Warning", value: stats.warning, color: "warning" },
    { label: "Breaking", value: stats.attention, color: "breaking" },
    { label: "Unassessed", value: stats.unassessed, color: "unassessed" },
  ];
  return <>
    <PageHeading title="Workspace overview" description="Review your local API catalog and saved contract comparisons." action={() => setModal("add")} />
    <Link className="button primary" href="/demo/analyze">Analyze API changes</Link>
    {error && <p role="alert" className="error-banner">{error}</p>}
    <section className="metric-grid" aria-label="Workspace metrics">
      {metrics.map(({ label, value, note, icon: Icon, color }) => <Link className="metric-card" key={label}
        href={label === "Registered APIs" ? "/demo/apis" : label === "Breaking changes" && firstBreaking ? "/demo/changes/" + firstBreaking.id : "/demo/changes"}>
        <div className={"metric-icon " + color}><Icon size={19} strokeWidth={1.8} /></div>
        <div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-note">{note}</div>
      </Link>)}
    </section>
    <div className="dashboard-grid">
      <section className="panel activity-panel">
        <div className="panel-heading"><div><h2>Recent activity</h2><p>Latest events across your API catalog</p></div><TextLink href="/demo/changes">View changes</TextLink></div>
        {comparisons.length ? <div className="activity-list">{comparisons.slice(0, 5).map(c => <Link className="activity-row" key={c.id} href={"/demo/changes/" + c.id}>
          <span className="activity-copy"><strong>{c.apiName}{catalog.apis.find(api => api.id === c.apiId)?.demonstration ? " · Fictional sample" : ""}</strong><span>{c.fromVersion} → {c.toVersion} · {countChanges(c.changes).breaking} breaking</span></span>
          <time>{formatTimestamp(c.createdAt)}</time></Link>)}</div> : <div className="empty-inline"><strong>No saved comparisons</strong><p>Analyze two specifications to see findings here.</p></div>}
      </section>
      <section className="panel health-panel">
        <div className="panel-heading"><div><h2>API health</h2><p>Latest saved comparison per API</p></div><Activity size={19} className="subtle-icon" /></div>
        <div className="health-body">
          <div className="health-total"><strong>{stats.total}</strong><span>APIs in catalog</span></div>
          <div className="health-bar" aria-label="API status distribution">
            {stats.total ? health.filter((item) => item.value > 0).map((item) => <span key={item.label} className={item.color} style={{ flex: item.value }} />) : <span className="unassessed" style={{ flex: 1 }} />}
          </div>
          <div className="health-legend">{health.filter((item) => item.label !== "Unassessed" || item.value > 0).map((item) => <div key={item.label}>
            <span className={"legend-dot " + item.color} /><span>{item.label}</span><strong>{item.value}</strong>
          </div>)}</div>
        </div>
        <div className="panel-footer"><TextLink href="/demo/apis">Open API registry</TextLink></div>
      </section>
    </div>
    <section className="connection-panel">
      <div className="connection-content"><span className="connection-icon"><GitBranch size={21} /></span>
        <div><div className="eyebrow">DEPENDENCY MAPPING</div><h2>Understand downstream impact</h2>
          <p>Explore how APIs connect to internal services and business workflows.</p>
          <Link className="button secondary" href="/demo/dependencies"><Boxes size={16} /> Explore dependencies <ArrowUpRight size={15} /></Link>
        </div>
      </div>
    </section>
  </>;
}
