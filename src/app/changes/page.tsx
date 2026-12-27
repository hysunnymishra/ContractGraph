"use client";

import { useState } from "react";
import { useWorkspace } from "@/features/catalog/workspace-provider";
import { ActivityList, PageHeading } from "@/components/view-parts";
import { ComparisonHistory } from "@/features/intelligence/comparison-history";

export default function ChangesPage() {
  const { catalog } = useWorkspace();
  const [filter, setFilter] = useState("All events");
  const items = catalog.activity.filter((item) => filter === "All events" || item.kind === filter);
  return <>
    <PageHeading title="Changes" description="Review recorded changes and activity across your APIs." demo={catalog.demonstration} />
    <ComparisonHistory />
    <section className="panel">
      <div className="panel-heading"><div><h2>Change history</h2><p>Events recorded in this workspace</p></div>
        <label className="select-field"><select aria-label="Filter events" value={filter} onChange={(event) => setFilter(event.target.value)}>
          {["All events", "Breaking change", "Schema updated", "API added"].map((item) => <option key={item}>{item}</option>)}
        </select></label>
      </div>
      <ActivityList items={items} />
    </section>
  </>;
}
