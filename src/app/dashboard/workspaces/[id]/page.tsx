import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/features/auth/server";
import { CloudShell, cloudContext } from "@/features/auth/cloud-workspace";
export const dynamic = "force-dynamic";

export default async function Workspace({ params }: { params: Promise<{id:string}> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  const context = await cloudContext(user);
  if (!context) notFound();
  // The context contains only workspaces returned under the verified user's RLS.
  const org = context.organizations.find(o=>o.workspaces.some(w=>w.id === id));
  const ws = org?.workspaces.find(w=>w.id === id);
  if (!org || !ws) notFound();
  return <CloudShell context={context}>
    <div className="cloud-title"><span className="eyebrow">{org.name} · {org.role}</span><h1>{ws.name}</h1><p>{ws.description || "Workspace overview"}</p></div>
    <section className="cloud-panel"><h2>Product data</h2><p>Cloud contracts and dependency graphs will be available in a later phase.</p>
      <Link className="button secondary" href="/demo">Explore local demo</Link></section>
    <Link className="text-link" href="/dashboard">Back to dashboard</Link>
  </CloudShell>;
}
