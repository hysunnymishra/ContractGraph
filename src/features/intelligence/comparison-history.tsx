"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { intelligenceStore } from "@/data/intelligence-store";
import { countChanges, type Comparison } from "@/domain/openapi/types";
import { formatTimestamp } from "@/components/view-parts";
import { CompatibilityBadge } from "./comparison-details";

export function ComparisonHistory() {
  const [items, setItems] = useState<Comparison[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void intelligenceStore.comparisons().then((records) => {
      if (active) setItems(records.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    }).catch(() => { if (active) setError("Comparison history could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <section className="panel history-panel">
    <div className="panel-heading"><div><h2>Version comparisons</h2><p>Saved results from imported specifications</p></div></div>
    {loading ? <p className="inline-message" role="status">Loading comparisons…</p> : error ? <p className="error-banner" role="alert">{error}</p> :
      items.length ? <div className="table-scroll"><table className="api-table"><thead><tr><th>API</th><th>Versions</th><th>Compared</th><th>Changes</th><th>Result</th></tr></thead>
        <tbody>{items.map((item) => {
          const counts = countChanges(item.changes);
          const result = counts.breaking ? "BREAKING" : counts.review ? "REVIEW_REQUIRED" : "NON_BREAKING";
          return <tr key={item.id}><td><Link className="api-name-link" href={"/demo/changes/" + item.id}>{item.apiName}</Link></td>
            <td>{item.fromVersion} → {item.toVersion}</td><td>{formatTimestamp(item.createdAt)}</td>
            <td>{counts.breaking} breaking · {counts.review} review · {counts.nonBreaking} non-breaking</td>
            <td><CompatibilityBadge value={result} /></td></tr>;
        })}</tbody></table></div> :
        <div className="empty-inline"><strong>No comparisons yet</strong><p>Open an API in the registry to compare two imported versions.</p><Link className="text-link" href="/demo/apis">Open API registry</Link></div>}
  </section>;
}
