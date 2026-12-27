import Link from "next/link";
import { ArrowRight, Boxes, CheckCircle2, GitBranch, Layers3 } from "lucide-react";
import { destination, requireUser } from "@/features/auth/server";
import { CloudShell, cloudContext } from "@/features/auth/cloud-workspace";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const user = await requireUser();
  if (await destination(user.id) !== "/dashboard") redirect("/onboarding");
  const context = await cloudContext(user);
  if (!context) return <main className="auth-card"><h1>Workspace unavailable</h1><p role="alert">Unable to load your workspace. Please refresh.</p></main>;
  return <CloudShell context={context}>
    <div className="cloud-title"><span className="eyebrow">Workspace overview</span><h1>Welcome, {context.displayName}</h1>
      <p>Manage your authorized organizations and workspaces.</p></div>
    <section id="workspaces" className="cloud-panel">
      <h2>Organizations and workspaces</h2>
      {context.organizations.map(org=><div className="cloud-org" key={org.id}>
        <div className="cloud-org-heading"><strong>{org.name}</strong><span className="role-badge">{org.role}</span></div>
        {org.workspaces.length ? org.workspaces.map(ws=><Link key={ws.id} className="workspace-card" href={"/dashboard/workspaces/"+ws.id}>
          <Boxes size={18}/><span><strong>{ws.name}</strong><small>{ws.description || "Workspace"}</small></span><ArrowRight size={16}/>
        </Link>) : <p>No workspaces yet.</p>}
      </div>)}
    </section>
    <section className="cloud-panel"><h2>Onboarding checklist</h2>
      <ul className="cloud-checklist"><li><CheckCircle2 size={18}/> Account verified</li><li><CheckCircle2 size={18}/> Organization membership established</li>
        <li><CheckCircle2 size={18}/> Review your workspace access above</li></ul>
    </section>
    <section className="cloud-empty"><div><Layers3 size={20}/><h2>API catalog</h2><p>Cloud contract storage is planned for a later phase. Explore imports and comparisons locally.</p></div>
      <div><GitBranch size={20}/><h2>Dependency intelligence</h2><p>Cloud graphs and regression plans are not available yet. The demo runs in your browser.</p></div>
    </section>
    <Link className="button primary" href="/demo">Explore demo <ArrowRight size={16}/></Link>
  </CloudShell>;
}
