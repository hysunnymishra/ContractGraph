"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Background, BackgroundVariant, Controls, Handle, MarkerType, Position as HandlePosition, ReactFlow,
  type Node, type Edge, type NodeProps, type OnNodesChange } from "@xyflow/react";
import { Boxes, Cable, CirclePlus, GitBranch, Layers3, Link2, Route, Workflow } from "lucide-react";
import { PageHeading } from "@/components/view-parts";
import { useWorkspace } from "@/features/catalog/workspace-provider";
import { nodeTypes, statuses, type DependencyNode, type Position } from "@/domain/dependencies/model";
import { ordersDemoGraph } from "@/data/orders-demo";
import { useDependencyGraph } from "./use-graph";
import { EdgeDialog, NodeDialog } from "./graph-dialogs";
import "@xyflow/react/dist/style.css";

const icons = { API: Layers3, ENDPOINT: Route, SERVICE: Boxes, INTEGRATION: Cable, WORKFLOW: Workflow };
const labels = { API: "API", ENDPOINT: "Endpoint", SERVICE: "Service", INTEGRATION: "Integration", WORKFLOW: "Workflow" };
type FlowNode = Node<{ node: DependencyNode }, "component">;
function ComponentNode({ data, selected }: NodeProps<FlowNode>) {
  const Icon = icons[data.node.type];
  return <div className={"flow-node " + data.node.type.toLowerCase() + (selected ? " selected" : "")}>
    <Handle type="target" position={HandlePosition.Left} />
    <span className="flow-node-icon"><Icon size={17} /></span>
    <span><small>{labels[data.node.type]}{data.node.demonstration ? " · Demo" : ""}</small><strong>{data.node.label}</strong></span>
    <Handle type="source" position={HandlePosition.Right} />
  </div>;
}
const flowTypes = { component: ComponentNode };
const column = { API: 0, ENDPOINT: 1, SERVICE: 2, INTEGRATION: 2, WORKFLOW: 3 };

export function DependencyWorkspace({ initialNode, initialEdge }: { initialNode?: string; initialEdge?: string }) {
  const { registerOrdersExample } = useWorkspace();
  const { graph, loading, error, setError, run } = useDependencyGraph();
  const [dialog, setDialog] = useState<"node" | "edge" | "edit" | null>(null);
  const [selection, setSelection] = useState<{ kind: "node" | "edge"; id: string } | null>(initialEdge ? { kind: "edge", id: initialEdge } : initialNode ? { kind: "node", id: initialNode } : null);
  const [nodeFilter, setNodeFilter] = useState("All types");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [drag, setDrag] = useState<Record<string, Position>>({});
  const [sizes, setSizes] = useState<Record<string, { measured?: FlowNode["measured"]; width?: number; height?: number }>>({});
  const [busy, setBusy] = useState(false);
  const selectedNode = selection?.kind === "node" ? graph.nodes.find((node) => node.id === selection.id) : undefined;
  const selectedEdge = selection?.kind === "edge" ? graph.edges.find((edge) => edge.id === selection.id) : undefined;
  const edges = useMemo(() => graph.edges.filter((edge) => statusFilter === "All statuses" || edge.status === statusFilter), [graph.edges, statusFilter]);
  const nodes = useMemo<FlowNode[]>(() => {
    const rows = [0, 0, 0, 0];
    const connected = new Set(edges.flatMap((edge) => [edge.source, edge.target]));
    return [...graph.nodes].sort((a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id)).flatMap((node) => {
      const col = column[node.type];
      const index = rows[col]++;
      if ((nodeFilter !== "All types" && node.type !== nodeFilter) || (statusFilter !== "All statuses" && !connected.has(node.id))) return [];
      return [{ id: node.id, type: "component" as const, data: { node }, ...sizes[node.id], selected: selection?.kind === "node" && selection.id === node.id,
        position: drag[node.id] || graph.positions[node.id] || { x: col * 270, y: index * 105 } }];
    });
  }, [graph, drag, sizes, edges, nodeFilter, statusFilter, selection]);
  const flowEdges = useMemo<Edge[]>(() => {
    const visible = new Set(nodes.map((node) => node.id));
    return edges.filter((edge) => visible.has(edge.source) && visible.has(edge.target)).map((edge) => ({
      id: edge.id, source: edge.source, target: edge.target, label: edge.status === "CONFIRMED" ? "Confirmed" : "Inferred",
      selected: selection?.kind === "edge" && selection.id === edge.id,
      markerEnd: { type: MarkerType.ArrowClosed, color: edge.status === "CONFIRMED" ? "#3455d1" : "#8993a8" },
      style: { stroke: edge.status === "CONFIRMED" ? "#3455d1" : "#8993a8", strokeWidth: 2, strokeDasharray: edge.status === "INFERRED" ? "6 5" : undefined },
    }));
  }, [edges, nodes, selection]);
  const onNodesChange: OnNodesChange<FlowNode> = (changes) => {
    const positions = changes.getByType("position");
    if (positions.length) setDrag((previous) => {
      const next = { ...previous };
      for (const change of positions) if (change.position) next[change.id] = change.position;
      return next;
    });
    const dimensions = changes.getByType("dimensions");
    if (dimensions.length) setSizes((previous) => {
      const next = { ...previous };
      for (const change of dimensions) {
        if (!change.dimensions) continue;
        const size = { ...next[change.id], measured: change.dimensions };
        if (change.setAttributes === true || change.setAttributes === "width") size.width = change.dimensions.width;
        if (change.setAttributes === true || change.setAttributes === "height") size.height = change.dimensions.height;
        next[change.id] = size;
      }
      return next;
    });
    const selections = changes.getByType("select");
    if (selections.length) setSelection((previous) => {
      let next = previous;
      for (const change of selections) {
        if (change.selected) next = { kind: "node", id: change.id };
        else if (next?.kind === "node" && next.id === change.id) next = null;
      }
      return next;
    });
  };
  async function savePosition(id: string, position: Position) {
    try { await run({ type: "position", id, position }); }
    catch { setError("The graph position could not be saved."); }
  }
  async function example() {
    setBusy(true); setError("");
    try {
      await registerOrdersExample();
      await run({ type: "example", graph: ordersDemoGraph() });
    } catch { setError("The fictional example could not be loaded."); } finally { setBusy(false); }
  }
  return <>
    <PageHeading title="Dependencies" description="Map upstream APIs to downstream services and workflows." />
    <div className="dependency-toolbar">
      <button className="button primary" disabled={loading} onClick={() => setDialog("node")}><CirclePlus size={16} /> Add component</button>
      <button className="button secondary" disabled={!graph.nodes.length} onClick={() => setDialog("edge")}><Link2 size={16} /> Register dependency</button>
      {!graph.nodes.some((node) => node.id === "demo-billing") && <button className="button secondary" disabled={busy || loading} onClick={() => void example()}>Load fictional example</button>}
    </div>
    {error && <p className="error-banner" role="alert">{error}</p>}
    <section className="panel graph-panel">
      <div className="panel-heading"><div><h2>Dependency graph</h2><p>{graph.nodes.length} components · {graph.edges.length} relationships</p></div>
        <div className="graph-filters">
          <select aria-label="Filter node type" value={nodeFilter} onChange={(event) => setNodeFilter(event.target.value)}>
            <option>All types</option>{nodeTypes.map((type) => <option key={type} value={type}>{labels[type]}</option>)}</select>
          <select aria-label="Filter dependency status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option>All statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}</select>
        </div>
      </div>
      <div className="graph-workspace">
        <div className="graph-canvas">
          {loading ? <p className="inline-message" role="status">Loading graph…</p> : nodes.length ? <ReactFlow<FlowNode, Edge>
            nodes={nodes} edges={flowEdges} nodeTypes={flowTypes} onNodesChange={onNodesChange} fitView
            onNodeClick={(_, node) => setSelection({ kind: "node", id: node.id })}
            onEdgeClick={(_, edge) => setSelection({ kind: "edge", id: edge.id })}
            onPaneClick={() => setSelection(null)} onNodeDragStop={(_, node) => void savePosition(node.id, node.position)}
            nodesConnectable={false}>
            <Background variant={BackgroundVariant.Dots} gap={22} size={1.5} color="#cbd3e1" /><Controls />
          </ReactFlow> : <div className="graph-empty"><span className="connection-icon"><GitBranch size={22} /></span>
            <h2>{graph.nodes.length ? "No matching components" : "No components yet"}</h2>
            <p>{graph.nodes.length ? "Adjust the filters to see the graph." : "Add a component or load the fictional example to begin."}</p></div>}
        </div>
        <aside className="graph-inspector" aria-label="Graph details">
          <h2>Details</h2>
          {selectedNode ? <><span className="node-type-label">{labels[selectedNode.type]}</span><h3>{selectedNode.label}</h3>
            <p>{selectedNode.description || "No description provided."}</p>
            {selectedNode.demonstration && <span className="demo-badge">Fictional example</span>}
            {selectedNode.apiId && <Link className="text-link" href={"/apis/" + encodeURIComponent(selectedNode.apiId)}>View API versions</Link>}
            <strong>Relationships</strong>
            {graph.edges.filter((edge) => edge.source === selectedNode.id || edge.target === selectedNode.id).map((edge) =>
              <button className="inspector-link" key={edge.id} onClick={() => setSelection({ kind: "edge", id: edge.id })}>
                {graph.nodes.find((node) => node.id === (edge.source === selectedNode.id ? edge.target : edge.source))?.label} · {edge.status}
              </button>)}
            {!graph.edges.some((edge) => edge.source === selectedNode.id || edge.target === selectedNode.id) && <p>No relationships recorded.</p>}
          </> : selectedEdge ? <><span className={"edge-status " + selectedEdge.status.toLowerCase()}>{selectedEdge.status}</span>
            <h3>{selectedEdge.relationship}</h3><p>{graph.nodes.find((node) => node.id === selectedEdge.source)?.label} → {graph.nodes.find((node) => node.id === selectedEdge.target)?.label}</p>
            <strong>Evidence</strong><p>{selectedEdge.evidence || (selectedEdge.userConfirmed ? "Explicit user confirmation" : "No evidence recorded")}</p>
            {selectedEdge.confidence && <p>Confidence: {selectedEdge.confidence}</p>}
            {selectedEdge.demonstration && <span className="demo-badge">Fictional example</span>}
            <button className="button secondary" onClick={() => setDialog("edit")}>Edit dependency</button>
          </> : <p>Select a component or relationship to inspect its details.</p>}
        </aside>
      </div>
    </section>
    {dialog === "node" && <NodeDialog run={run} close={() => setDialog(null)} />}
    {(dialog === "edge" || dialog === "edit") && <EdgeDialog graph={graph} run={run} edge={dialog === "edit" ? selectedEdge : undefined} close={() => { setDialog(null); setSelection(null); }} />}
  </>;
}
