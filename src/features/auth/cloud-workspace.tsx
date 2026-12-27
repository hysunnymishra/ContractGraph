import "server-only";
import Link from "next/link";
import { Boxes, ChevronDown, LayoutDashboard, LogOut, ArrowUpRight } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { BrandMark } from "@/components/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { signout } from "./actions";
import { authorizedOrganizations } from "./cloud-data";

export async function cloudContext(user: User) {
  const client = await createServerSupabaseClient();
  const [members, orgs, workspaces] = await Promise.all([
    client.from("organization_members").select("organization_id,role").eq("user_id",user.id),
    client.from("organizations").select("id,name").order("name"),
    client.from("workspaces").select("id,name,description,organization_id").order("name"),
  ]);
  if (members.error || orgs.error || workspaces.error) return null;
  const organizations = authorizedOrganizations(members.data,orgs.data,workspaces.data);
  const metadataName: unknown = user.user_metadata?.full_name;
  const displayName = typeof metadataName === "string" && metadataName.trim()
    ? metadataName.trim().slice(0,120) : (user.email?.split("@")[0] || "Account");
  return { organizations, displayName, email: user.email || "" };
}
export type CloudContext = NonNullable<Awaited<ReturnType<typeof cloudContext>>>;

export function CloudShell({ context, children }: { context: CloudContext; children: React.ReactNode }) {
  return <div className="cloud-shell">
    <aside className="cloud-sidebar">
      <Link href="/" className="cloud-brand"><BrandMark/><strong>ContractGraph</strong></Link>
      <div className="cloud-side-content">
        <span className="eyebrow">Cloud workspace</span>
        <nav aria-label="Workspace navigation">
          <Link href="/dashboard"><LayoutDashboard size={18}/> Overview</Link>
          <Link href="/dashboard#workspaces"><Boxes size={18}/> Workspaces</Link>
        </nav>
        <Link className="cloud-demo-link" href="/demo">Explore local demo <ArrowUpRight size={15}/></Link>
      </div>
    </aside>
    <div className="cloud-main">
      <header className="cloud-header">
        <div><span className="eyebrow">Authenticated workspace</span><strong>{context.organizations.map(o=>o.name).join(" · ") || "Workspace"}</strong></div>
        <details className="account-menu">
          <summary><span className="avatar">{context.displayName.slice(0,2).toUpperCase()}</span><span className="account-name">{context.displayName}</span><ChevronDown size={15}/></summary>
          <div className="account-popover"><strong>{context.displayName}</strong><span className="break-text">{context.email}</span>
            <form action={signout}><button type="submit"><LogOut size={16}/> Sign out</button></form></div>
        </details>
      </header>
      <main className="cloud-content">{children}</main>
    </div>
  </div>;
}
