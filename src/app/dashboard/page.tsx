"use client";

import { Activity, AlertTriangle, ArrowUpRight, Boxes, GitBranch, Layers3, Radio, RefreshCw } from "lucide-react";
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
    { label: "Monitored integrations", value: stats.monitored, note: "In this workspace", icon: Radio, color: "teal" },
  ];
  const health = [
    { label: "Healthy", value: stats.healthy, color: "healthy" },
    { label: "Warning", value: stats.warning, color: "warning" },
    { label: "Breaking", value: stats.attention, color: "breaking" },
    { label: "Unassessed", value: stats.unassessed, color: "unassessed" },
  ];
  return <>
    <PageHeading title="Workspace overview" description="A live view of your APIs, changes, and integration health." action={() => setModal("add")} demo={catalog.demonstration} />
    <section className="metric-grid" aria-label="Workspace metrics">
      {metrics.map(({ label, value, note, icon: Icon, color }) => <div className="metric-card" key={label}>
        <div className={"metric-icon " + color}><Icon size={19} strokeWidth={1.8} /></div>
        <div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-note">{note}</div>
      </div>)}
    </section>
    <div className="dashboard-grid">
      <section className="panel activity-panel">
        <div className="panel-heading"><div><h2>Recent activity</h2><p>Latest events across your API catalog</p></div><TextLink href="/changes">View changes</TextLink></div>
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
        <div className="panel-footer"><TextLink href="/apis">Open API registry</TextLink></div>
      </section>
    </div>
    <section className="connection-panel">
      <div className="connection-content"><span className="connection-icon"><GitBranch size={21} /></span>
        <div><div className="eyebrow">DEPENDENCY MAPPING</div><h2>Understand downstream impact</h2>
          <p>Explore how APIs connect to internal services and business workflows.</p>
          <Link className="button secondary" href="/dependencies"><Boxes size={16} /> Explore dependencies <ArrowUpRight size={15} /></Link>
        </div>
      </div>
      <div className="graph-preview" aria-hidden="true">
        <svg viewBox="0 0 300 132" fill="none">
          <path d="M75 66H121 Q135 66 135 48V34 Q135 20 151 20H198 M75 66H198 M75 66H121 Q135 66 135 84V98 Q135 112 151 112H198" stroke="#b4c2e7" strokeWidth="1.6" />
          <rect x="17" y="46" width="62" height="40" rx="8" fill="#eef2ff" stroke="#b5c2ed" />
          <rect x="198" y="4" width="75" height="32" rx="7" fill="white" stroke="#cbd5e8" />
          <rect x="198" y="50" width="75" height="32" rx="7" fill="white" stroke="#cbd5e8" />
          <rect x="198" y="96" width="75" height="32" rx="7" fill="white" stroke="#cbd5e8" />
          <g fill="#7185c1"><circle cx="31" cy="66" r="4" /><circle cx="210" cy="20" r="3" /><circle cx="210" cy="66" r="3" /><circle cx="210" cy="112" r="3" /></g>
          <g stroke="#a2afd0" strokeWidth="3" strokeLinecap="round"><path d="M41 62h24 M41 69h16 M220 20h38 M220 66h38 M220 112h38" /></g>
        </svg>
      </div>
    </section>
  </>;
}
