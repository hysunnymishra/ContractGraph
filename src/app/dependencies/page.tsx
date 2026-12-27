"use client";

import { Background, BackgroundVariant, ReactFlow } from "@xyflow/react";
import { GitBranch } from "lucide-react";
import { PageHeading } from "@/components/view-parts";
import "@xyflow/react/dist/style.css";

export default function DependenciesPage() {
  return <>
    <PageHeading title="Dependencies" description="Understand connections between APIs, services, and workflows." />
    <section className="panel graph-panel">
      <div className="panel-heading"><div><h2>Dependency graph</h2><p>Workspace dependency map</p></div></div>
      <div className="graph-canvas">
        <ReactFlow nodes={[]} edges={[]} nodesDraggable={false} nodesConnectable={false} zoomOnScroll={false} panOnDrag={false} proOptions={{ hideAttribution: true }}>
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.5} color="#cbd3e1" />
        </ReactFlow>
        <div className="graph-empty"><span className="connection-icon"><GitBranch size={22} /></span>
          <h2>No dependencies mapped</h2><p>Service and workflow connections will appear here when dependency mapping is available.</p>
        </div>
      </div>
    </section>
  </>;
}
