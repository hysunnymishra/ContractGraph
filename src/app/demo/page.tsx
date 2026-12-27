"use client";

import { Activity, AlertTriangle, ArrowUpRight, Boxes, GitBranch, Layers3, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useWorkspace } from "@/features/catalog/workspace-provider";
import { summarizeCatalog } from "@/domain/catalog";
import { ActivityList, PageHeading, TextLink } from "@/components/view-parts";

export default function Dashboard() {
  const { catalog, setModal } = useWorkspace();
  const stats = summarizeCatalog(catalog);
  const metrics = [
    { label: "Registered APIs", value: stats.total, note: "Across your workspace", icon: Layers3, color: "indigo" },
    { label: "APIs with changes", value: stats.changed, note: "With recorded changes", icon: RefreshCw, color: "blue" },
    { label: "Breaking changes", value: stats.breaking, note: "Requires attention", icon: AlertTriangle, color: "amber" },
  ];
  const health = [
    { label: "Healthy", value: stats.healthy, color: "healthy" },
    { label: "Warning", value: stats.warning, color: "warning" },
    { label: "Breaking", value: stats.attention, color: "breaking" },
    { label: "Unassessed", value: stats.unassessed, color: "unassessed" },
  ];
  return <>
    <PageHeading title="Workspace overview" description="Review your local API catalog and recorded contract changes." action={() => setModal("add")} demo={catalog.demonstration} />
    <section className="metric-grid" aria-label="Workspace metrics">
      {metrics.map(({ label, value, note, icon: Icon, color }) => <div className="metric-card" key={label}>
        <div className={"metric-icon " + color}><Icon size={19} strokeWidth={1.8} /></div>
        <div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-note">{note}</div>
      </div>)}
    </section>
    <div className="dashboard-grid">
      <section className="panel activity-panel">
        <div className="panel-heading"><div><h2>Recent activity</h2><p>Latest events across your API catalog</p></div><TextLink href="/demo/changes">View changes</TextLink></div>
        <ActivityList items={catalog.activity.slice(0, 5)} />
      </section>
      <section className="panel health-panel">
        <div className="panel-heading"><div><h2>API health</h2><p>Current catalog status</p></div><Activity size={19} className="subtle-icon" /></div>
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
