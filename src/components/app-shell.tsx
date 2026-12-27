"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Activity, Bell, Boxes, ChevronDown, ChevronRight, Command, GitBranch, LayoutDashboard, Layers3, Menu, PanelLeftClose, PanelLeftOpen, Search, Settings2, X, FlaskConical } from "lucide-react";
import { useWorkspace } from "@/features/catalog/workspace-provider";
import { AddApiDialog } from "@/features/catalog/add-api-dialog";
import { Dialog } from "@/components/dialog";

const navigation = [
  { href: "/demo", label: "Overview", icon: LayoutDashboard },
  { href: "/demo/analyze", label: "Analyze API changes", icon: Layers3 },
  { href: "/demo/apis", label: "API Registry", icon: Layers3 },
  { href: "/demo/changes", label: "Changes", icon: Activity },
  { href: "/demo/dependencies", label: "Dependencies", icon: GitBranch },
  { href: "/demo/tests", label: "Regression Tests", icon: FlaskConical },
  { href: "/demo/settings", label: "Settings", icon: Settings2 },
];
function activeRoute(pathname: string, href: string) {
  return pathname === href || (href !== "/demo" && pathname.startsWith(href + "/"));
}
const sidebarKey = "contractgraph.sidebar.collapsed";
function subscribeSidebar(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("contractgraph-sidebar", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("contractgraph-sidebar", listener);
  };
}
function sidebarSnapshot() {
  try { return localStorage.getItem(sidebarKey) === "true"; } catch { return false; }
}
function toggleSidebar() {
  try { localStorage.setItem(sidebarKey, String(!sidebarSnapshot())); } catch { return; }
  window.dispatchEvent(new Event("contractgraph-sidebar"));
}

export function BrandMark({ small = false }: { small?: boolean }) {
  return <span className={small ? "brand-mark small" : "brand-mark"} aria-hidden="true">
    <svg viewBox="0 0 32 32" fill="none">
      <path d="M8 10.5 16 6l8 4.5v10L16 25l-8-4.5v-10Z M8 10.5l8 5 8-5 M16 15.5V25" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <circle cx="16" cy="6" r="2" fill="currentColor" /><circle cx="8" cy="10.5" r="2" fill="currentColor" />
      <circle cx="24" cy="10.5" r="2" fill="currentColor" /><circle cx="16" cy="15.5" r="2" fill="currentColor" />
    </svg>
  </span>;
}

function SearchDialog() {
  const { catalog, setModal } = useWorkspace();
  const [query, setQuery] = useState("");
  const router = useRouter();
  const results = [
    ...navigation.map((item) => ({ label: item.label, href: item.href, subtitle: "Page" })),
    ...catalog.apis.map((api) => ({ label: api.name, href: "/demo/apis?search=" + encodeURIComponent(api.name), subtitle: api.provider })),
  ].filter((item) => (item.label + " " + item.subtitle).toLowerCase().includes(query.toLowerCase()));
  return <Dialog title="Search workspace" description="Find a page or registered API." onClose={() => setModal(null)}>
    <input autoFocus className="search-input" placeholder="Search pages and APIs…" value={query} onChange={(event) => setQuery(event.target.value)} />
    <div className="search-results">
      {results.length ? results.map((item) => <button key={item.href} onClick={() => { router.push(item.href); setModal(null); }}>
        <span>{item.label}<small>{item.subtitle}</small></span><ChevronRight size={16} />
      </button>) : <p className="muted">No matching results.</p>}
    </div>
  </Dialog>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { catalog, ready, modal, setModal, error, notice, dismissNotice } = useWorkspace();
  const [popover, setPopover] = useState<"workspace" | "notifications" | "profile" | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const collapsed = useSyncExternalStore(subscribeSidebar, sidebarSnapshot, () => false);
  const current = navigation.find((item) => activeRoute(pathname, item.href))?.label || "Overview";
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault(); setModal("search");
      }
      if (event.key === "Escape") { setPopover(null); setMobileOpen(false); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setModal]);
  function toggle(which: typeof popover) { setPopover(popover === which ? null : which); }
  return <div className={"app-shell" + (collapsed ? " sidebar-collapsed" : "")} data-workspace-ready={ready}>
    {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
    <aside className={"sidebar" + (mobileOpen ? " mobile-open" : "")}>
      <Link href="/demo" className="brand" aria-label="ContractGraph home" onClick={() => setMobileOpen(false)}><BrandMark /><span>ContractGraph</span></Link>
      <div className="sidebar-body">
        <div className="section-label">Workspace</div>
        <div className="popover-anchor">
          <button className="workspace-switch" title="Workspace settings" aria-label="Local workspace" onClick={() => toggle("workspace")} aria-expanded={popover === "workspace"}>
            <span className="workspace-icon"><Boxes size={18} /></span>
            <span className="workspace-text"><strong>Local workspace</strong><small>Browser storage</small></span>
            <ChevronDown size={15} />
          </button>
          {popover === "workspace" && <div className="popover workspace-popover"><strong>Local workspace</strong><p>Stored in this browser</p><Link href="/demo/settings" onClick={() => { setPopover(null); setMobileOpen(false); }}>Workspace settings <ChevronRight size={14} /></Link></div>}
        </div>
        <div className="section-label nav-label">Platform</div>
        <nav aria-label="Main navigation" className="navigation">
          {navigation.map(({ href, label, icon: Icon }) => <Link key={href} href={href} title={label} aria-label={label} className={activeRoute(pathname, href) ? "nav-link active" : "nav-link"}
            aria-current={activeRoute(pathname, href) ? "page" : undefined} onClick={() => { setMobileOpen(false); setPopover(null); }}>
            <Icon size={19} strokeWidth={1.8} /><span>{label}</span>
            {label === "Changes" && catalog.activity.some((item) => item.kind === "Breaking change") && <span className="nav-indicator" />}
          </Link>)}
        </nav>
      </div>
      <div className="sidebar-footer">
        <button className="sidebar-toggle" onClick={toggleSidebar} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}<span>Collapse sidebar</span>
        </button>
        <div className="local-indicator"><span /> Local workspace</div>
        <div className="sidebar-profile"><span className="avatar">CG</span><span><strong>Workspace user</strong><small>Local session</small></span></div>
      </div>
    </aside>
    <div className="main-column">
      <header className="topbar">
        <div className="breadcrumb">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
          <span className="crumb-root">Workspace</span><ChevronRight size={15} /><strong>{current}</strong>
        </div>
        <div className="header-actions">
          <button className="header-search" onClick={() => setModal("search")}><Search size={17} /><span>Search workspace</span><kbd><Command size={12} /> K</kbd></button>
          <div className="popover-anchor">
            <button className="icon-button notification-button" aria-label="Notifications" aria-expanded={popover === "notifications"} onClick={() => toggle("notifications")}><Bell size={19} />
              {catalog.activity.some((item) => item.kind === "Breaking change") && <span className="notification-dot" />}</button>
            {popover === "notifications" && <div className="popover"><strong>Notifications</strong>
              <p>{catalog.activity.filter((item) => item.kind === "Breaking change").length} breaking changes in this workspace.</p>
              <Link href="/demo/changes" onClick={() => setPopover(null)}>View changes <ChevronRight size={14} /></Link></div>}
          </div>
          <div className="popover-anchor">
            <button className="profile-button" aria-label="User menu" aria-expanded={popover === "profile"} onClick={() => toggle("profile")}><span className="avatar">CG</span><ChevronDown size={14} /></button>
            {popover === "profile" && <div className="popover"><strong>Workspace user</strong><p>Local demonstration session</p>
              <Link href="/demo/settings" onClick={() => setPopover(null)}><Settings2 size={15} /> Settings</Link></div>}
          </div>
        </div>
      </header>
      <main className="main-content">
        {error && <div className="error-banner" role="alert">{error}</div>}
        {children}
      </main>
    </div>
    {modal === "add" && <AddApiDialog />}
    {modal === "search" && <SearchDialog />}
    {notice && <div className="notice" role="status">{notice}<button className="icon-button" aria-label="Dismiss message" onClick={dismissNotice}><X size={16} /></button></div>}
  </div>;
}
