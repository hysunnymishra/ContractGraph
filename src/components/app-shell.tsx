"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Activity, ArrowLeft, ChevronRight, Command, GitBranch, LayoutDashboard, Layers3, Menu, PanelLeftClose, PanelLeftOpen, Search, Settings2, ShieldCheck, X, FlaskConical } from "lucide-react";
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
    <svg viewBox="0 0 64 64" fill="none">
      <rect width="64" height="64" rx="16" fill="#17243D"/>
      <path d="M20 15H13V49H20M44 15H51V49H44" stroke="#92E9CE" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M24 32 39 21M24 32 39 43" stroke="#92E9CE" strokeWidth="3" strokeLinecap="round"/>
      <circle cx="23" cy="32" r="4.5" fill="#F5F8FF"/>
      <circle cx="39" cy="21" r="4.5" fill="#92E9CE"/>
      <circle cx="39" cy="43" r="4.5" fill="#92E9CE"/>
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
  const [mobileOpen, setMobileOpen] = useState(false);
  const collapsed = useSyncExternalStore(subscribeSidebar, sidebarSnapshot, () => false);
  const current = navigation.find((item) => activeRoute(pathname, item.href))?.label || "Overview";
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault(); setModal("search");
      }
      if (event.key === "Escape") { setMobileOpen(false); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setModal]);
  return <div className={"app-shell" + (collapsed ? " sidebar-collapsed" : "")} data-workspace-ready={ready}>
    {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
    <aside className={"sidebar" + (mobileOpen ? " mobile-open" : "")}>
      <Link href="/demo" className="brand" aria-label="ContractGraph home" onClick={() => setMobileOpen(false)}><BrandMark /><span>ContractGraph</span></Link>
      <div className="sidebar-body">
        <Link href="/demo/analyze" className={"workspace-primary" + (pathname === "/demo/analyze" ? " active" : "")} aria-current={pathname === "/demo/analyze" ? "page" : undefined} onClick={() => setMobileOpen(false)}><Layers3 size={18}/><span>New analysis</span></Link>
        <div className="section-label nav-label">Workspace</div>
        <nav aria-label="Main navigation" className="navigation">
          {navigation.filter(item => item.href !== "/demo/analyze").map(({ href, label, icon: Icon }) => <Link key={href} href={href} title={label} aria-label={label} className={activeRoute(pathname, href) ? "nav-link active" : "nav-link"}
            aria-current={activeRoute(pathname, href) ? "page" : undefined} onClick={() => setMobileOpen(false)}>
            <Icon size={19} strokeWidth={1.8} /><span>{label}</span>
            {label === "Changes" && catalog.activity.some((item) => item.kind === "Breaking change") && <span className="nav-indicator" />}
          </Link>)}
        </nav>
      </div>
      <div className="sidebar-footer">
        <button className="sidebar-toggle" onClick={toggleSidebar} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}<span>Collapse sidebar</span>
        </button>
        <div className="local-indicator"><ShieldCheck size={16}/> <span className="local-status-copy">Stored on this device</span></div>
        <Link href="/" className="sidebar-home"><ArrowLeft size={16}/><span>Back to home</span></Link>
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
          <span className="workspace-private"><ShieldCheck size={16}/> Browser-local</span>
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
