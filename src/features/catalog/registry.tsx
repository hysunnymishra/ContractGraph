"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { ListFilter, Search, Layers3 } from "lucide-react";
import { useWorkspace } from "@/features/catalog/workspace-provider";
import { environments, selectApis } from "@/domain/catalog";
import { formatDate, PageHeading, StatusBadge } from "@/components/view-parts";

export function Registry() {
  const { catalog, ready, setModal, registerExample } = useWorkspace();
  const [exampleState, setExampleState] = useState("");
  async function loadExample() {
    setExampleState("Loading example…");
    try { await registerExample(); setExampleState(""); }
    catch { setExampleState("Could not load the example. Check browser storage and retry."); }
  }
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("search") || "");
  const [environment, setEnvironment] = useState("All environments");
  const [sort, setSort] = useState("Recently updated");
  const apis = selectApis(catalog.apis, query, environment, sort);
  return <>
    <PageHeading title="API registry" description="Manage the APIs and specifications in your workspace." actionDisabled={!ready} action={() => setModal("add")} />
    {!catalog.apis.some((api) => api.id === "customer-example") && <div className="example-callout">
      <span>Explore the workflow with two fictional customer API specifications.</span>
      <button className="button secondary" disabled={!ready || exampleState === "Loading example…"} onClick={() => void loadExample()}>{exampleState === "Loading example…" ? exampleState : "Load example API"}</button>
    </div>}
    {exampleState && exampleState !== "Loading example…" && <p className="error-banner" role="alert">{exampleState}</p>}
    <section className="panel registry-panel">
      <div className="panel-heading"><div><h2>Registered APIs <span className="count-badge">{catalog.apis.length}</span></h2><p>API inventory and current versions</p></div></div>
      <div className="table-toolbar">
        <label className="search-field"><Search size={17} /><input aria-label="Search APIs" placeholder="Search APIs or providers…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <label className="select-field"><ListFilter size={16} /><select aria-label="Filter by environment" value={environment} onChange={(event) => setEnvironment(event.target.value)}>
          <option>All environments</option>{environments.map((item) => <option key={item}>{item}</option>)}
        </select></label>
        <label className="select-field"><select aria-label="Sort APIs" value={sort} onChange={(event) => setSort(event.target.value)}>
          <option>Recently updated</option><option>Name A–Z</option>
        </select></label>
      </div>
      {apis.length ? <div className="table-scroll"><table className="api-table"><thead><tr>
        <th>API / Provider</th><th>Version</th><th>Environment</th><th>Last updated</th><th>Status</th>
      </tr></thead><tbody>{apis.map((api) => <tr key={api.id}>
        <td><div className="api-name-cell"><span className="api-avatar">{api.provider.slice(0, 2).toUpperCase()}</span><span><Link className="api-name-link" href={"/demo/apis/" + encodeURIComponent(api.id)}>{api.name}</Link><small>{api.provider}{api.demonstration ? " · Fictional sample" : ""}</small></span></div></td>
        <td><span className="version-label">{api.version}</span></td><td>{api.environment}</td><td>{formatDate(api.updatedAt)}</td><td><StatusBadge status={api.status} /></td>
      </tr>)}</tbody></table></div> : <div className="empty-inline registry-empty"><Layers3 size={28} /><strong>{catalog.apis.length ? "No matching APIs" : "No APIs registered"}</strong>
        <p>{catalog.apis.length ? "Try a different search or environment filter." : "Add your first API to populate the registry."}</p>
        {catalog.apis.length ? <button className="button secondary" onClick={() => { setQuery(""); setEnvironment("All environments"); }}>Clear filters</button> :
          <button className="button primary" onClick={() => setModal("add")}>Add your first API</button>}
      </div>}
      <div className="table-footer">Showing {apis.length} of {catalog.apis.length} APIs</div>
    </section>
  </>;
}
