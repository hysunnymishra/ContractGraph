"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Background, BackgroundVariant, Controls, Handle, MarkerType, Position as HandlePosition, ReactFlow,
  type Node, type Edge, type NodeProps, type OnNodesChange, type ReactFlowInstance } from "@xyflow/react";
import { Boxes, Cable, CirclePlus, Crosshair, GitBranch, Layers3, LayoutGrid, Link2, Maximize2, Minimize2, Route, Scan, Undo2, Workflow, X } from "lucide-react";
import { PageHeading } from "@/components/view-parts";
import { useWorkspace } from "@/features/catalog/workspace-provider";
import { nodeTypes, statuses, validateEdge, type DependencyNode, type Position, type GraphCommand } from "@/domain/dependencies/model";
import { layoutGraph } from "@/domain/dependencies/layout";
import { ordersDemoGraph } from "@/data/orders-demo";
import { paymentDemoId, paymentGraph } from "@/data/payments-demo";
import { useDependencyGraph } from "./use-graph";
import { EdgeDialog, NodeDialog } from "./graph-dialogs";
import "@xyflow/react/dist/style.css";

const icons = { API: Layers3, ENDPOINT: Route, SERVICE: Boxes, INTEGRATION: Cable, WORKFLOW: Workflow };
const labels = { API: "API", ENDPOINT: "Endpoint", SERVICE: "Service", INTEGRATION: "Integration", WORKFLOW: "Workflow" };
type FlowNode = Node<{ node: DependencyNode }, "component">;
function ComponentNode({ data, selected }: NodeProps<FlowNode>) {
  const Icon = icons[data.node.type];
  return <div title={data.node.label} className={"flow-node " + data.node.type.toLowerCase() + (selected ? " selected" : "")}>
    <Handle type="target" position={HandlePosition.Left} />
    <span className="flow-node-icon"><Icon size={17} /></span>
    <span><small>{labels[data.node.type]}{data.node.demonstration ? " · Demo" : ""}</small><strong>{data.node.label}</strong></span>
    <Handle type="source" position={HandlePosition.Right} />
  </div>;
}
const flowTypes = { component: memo(ComponentNode) };
const column = { API: 0, ENDPOINT: 1, SERVICE: 2, INTEGRATION: 2, WORKFLOW: 3 };
function fitWorkspace(instance: ReactFlowInstance<FlowNode, Edge>, width: number) {
  if (width < 600) {
    const edges = instance.getEdges();
    const root = instance.getNodes().find((node) => node.data.node.type === "ENDPOINT" && edges.some((edge) => edge.source === node.id));
    const edge = root && edges.find((item) => item.source === root.id);
    if (root && edge) {
      void instance.fitView({ nodes: [{ id: root.id }], padding: 0.25, maxZoom: 1 });
      return;
    }
  }
  void instance.fitView({ padding: 0.18, maxZoom: 1 });
}

export function DependencyWorkspace({ initialNode, initialEdge, highlight }: { initialNode?: string; initialEdge?: string; highlight?: string }) {
  const { registerOrdersExample, registerPaymentsExample } = useWorkspace();
  const { graph, loading, error, setError, run } = useDependencyGraph();
  const [dialog, setDialog] = useState<"node" | "editNode" | "edge" | "edit" | null>(null);
  const [connection, setConnection] = useState<{ source: string; target: string }>();
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [focusRoot, setFocusRoot] = useState(initialNode || "");
  const pendingCenter = useRef("");
  const [undo, setUndo] = useState<GraphCommand>();
  const flow = useRef<ReactFlowInstance<FlowNode, Edge> | null>(null);
  const inspector = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLElement>(null);
  const fullscreenButton = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const fitRequested = useRef(true);
  const autoFit = useRef(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [compactView, setCompactView] = useState<"list" | "graph">(initialNode || initialEdge ? "graph" : "list");
  const highlighted = useMemo(() => new Set(highlight?.split(",").filter(Boolean)), [highlight]);
  const highlightedNodes = useMemo(() => {
    const ids = new Set<string>();
    for (const edge of graph.edges) if (highlighted.has(edge.id)) { ids.add(edge.source); ids.add(edge.target); }
    return ids;
  }, [graph.edges, highlighted]);
  const [selection, setSelection] = useState<{ kind: "node" | "edge"; id: string } | null>(initialEdge ? { kind: "edge", id: initialEdge } : initialNode ? { kind: "node", id: initialNode } : null);
  const [nodeFilter, setNodeFilter] = useState("All types");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [drag, setDrag] = useState<Record<string, Position>>({});
  const [sizes, setSizes] = useState<Record<string, { measured?: FlowNode["measured"]; width?: number; height?: number }>>({});
  const [busy, setBusy] = useState(false);
  const selectedNode = selection?.kind === "node" ? graph.nodes.find((node) => node.id === selection.id) : undefined;
  const selectedEdge = selection?.kind === "edge" ? graph.edges.find((edge) => edge.id === selection.id) : undefined;
  useEffect(() => {
    if (loading || !graph.nodes.length || !fitRequested.current) return;
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => {
      if (flow.current) {
        fitWorkspace(flow.current, canvas.current?.clientWidth || 0);
        fitRequested.current = false;
      }
    }));
    return () => cancelAnimationFrame(frame);
  }, [loading, graph, showAll]);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const instance = flow.current;
      if (!instance) return;
      if (autoFit.current) { fitWorkspace(instance, element.clientWidth); return; }
      if (selection?.kind !== "node") return;
      const node = instance.getNode(selection.id);
      if (!node) return;
      const view = instance.getViewport();
      const x = node.position.x * view.zoom + view.x;
      const y = node.position.y * view.zoom + view.y;
      const width = (node.measured?.width || 200) * view.zoom;
      const height = (node.measured?.height || 60) * view.zoom;
      if (x < 0 || y < 0 || x + width > element.clientWidth || y + height > element.clientHeight)
        void instance.fitView({ nodes: [{ id: node.id }], padding: 0.5, maxZoom: 1 });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [selection]);
  useEffect(() => {
    if (!fullscreen) return;
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) { setFullscreen(false); fullscreenButton.current?.focus(); }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [fullscreen]);
  useEffect(() => {
    if (!selection || fullscreen || dialog) return;
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSelection(null);
        requestAnimationFrame(() => previousFocus.current?.focus());
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [selection, fullscreen, dialog]);
  useEffect(() => {
    if (selection && window.matchMedia("(max-width: 900px)").matches) inspector.current?.focus();
  }, [selection]);
  const edges = useMemo(() => graph.edges.filter((edge) => statusFilter === "All statuses" || edge.status === statusFilter), [graph.edges, statusFilter]);
  const nodeData = useMemo(() => new Map(graph.nodes.map((node) => [node.id, { node }])), [graph.nodes]);
  const scope = useMemo(() => {
    if (showAll || graph.nodes.length <= 250) return null;
    const existing = new Set(graph.nodes.map((node) => node.id));
    const root = existing.has(focusRoot) ? focusRoot : graph.nodes.find((node) => node.type === "API")?.id || graph.nodes[0].id;
    const adjacent = new Map<string, string[]>();
    for (const edge of graph.edges) {
      const a = adjacent.get(edge.source) || []; a.push(edge.target); adjacent.set(edge.source, a);
      const b = adjacent.get(edge.target) || []; b.push(edge.source); adjacent.set(edge.target, b);
    }
    const ids = new Set([root]);
    const queue = [root];
    for (let i = 0; i < queue.length && ids.size < 120; i++) for (const id of adjacent.get(queue[i]) || []) {
      if (existing.has(id) && !ids.has(id) && ids.size < 120) { ids.add(id); queue.push(id); }
    }
    for (const id of existing) if (ids.size < 120) ids.add(id);
    for (const edge of graph.edges) if (highlighted.has(edge.id)) {
      if (existing.has(edge.source)) ids.add(edge.source);
      if (existing.has(edge.target)) ids.add(edge.target);
    }
    return ids;
  }, [graph.nodes, graph.edges, showAll, focusRoot, highlighted]);
  const nodes = useMemo<FlowNode[]>(() => {
    const rows = [0, 0, 0, 0];
    const connected = new Set(edges.flatMap((edge) => [edge.source, edge.target]));
    return [...graph.nodes].sort((a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id)).flatMap((node) => {
      if (scope && !scope.has(node.id)) return [];
      const col = column[node.type];
      const index = rows[col]++;
      if ((nodeFilter !== "All types" && node.type !== nodeFilter) || (statusFilter !== "All statuses" && !connected.has(node.id))) return [];
      return [{ id: node.id, type: "component" as const, data: nodeData.get(node.id) || { node }, ...sizes[node.id], style: { opacity: highlighted.size && !highlightedNodes.has(node.id) ? 0.3 : 1 }, selected: selection?.kind === "node" && selection.id === node.id,
        position: drag[node.id] || graph.positions[node.id] || { x: col * 270, y: index * 105 } }];
    });
  }, [graph, drag, sizes, edges, nodeFilter, statusFilter, selection, highlighted, highlightedNodes, scope, nodeData]);
  useEffect(() => {
    if (!pendingCenter.current) return;
    const id = pendingCenter.current;
    const frame = requestAnimationFrame(() => {
      if (flow.current?.getNode(id)) {
        void flow.current.fitView({ nodes: [{ id }], padding: 0.6, maxZoom: 1.2 });
        pendingCenter.current = "";
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [nodes]);
  const flowEdges = useMemo<Edge[]>(() => {
    const visible = new Set(nodes.map((node) => node.id));
    return edges.filter((edge) => visible.has(edge.source) && visible.has(edge.target)).map((edge) => ({
      id: edge.id, source: edge.source, target: edge.target,
      label: selection?.kind === "edge" && selection.id === edge.id ? (edge.status === "CONFIRMED" ? "Registered" : "Inferred") : undefined,
      selected: selection?.kind === "edge" && selection.id === edge.id,
      markerEnd: { type: MarkerType.ArrowClosed, color: edge.status === "CONFIRMED" ? "#3455d1" : "#8993a8" },
      style: { stroke: edge.status === "CONFIRMED" ? "#3455d1" : "#8993a8", strokeWidth: highlighted.has(edge.id) ? 4 : 2, opacity: highlighted.size && !highlighted.has(edge.id) ? 0.2 : 1, strokeDasharray: edge.status === "INFERRED" ? "6 5" : undefined },
    }));
  }, [edges, nodes, selection, highlighted]);
  const onNodesChange: OnNodesChange<FlowNode> = useCallback((changes) => {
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
  }, []);
  async function savePositions(nodes: FlowNode[]) {
    const positions = Object.fromEntries(nodes.map((node) => [node.id, node.position]));
    try { await run({ type: "positions", positions }); }
    catch { setError("The graph positions could not be saved."); }
  }
  async function editGraph(command: GraphCommand) {
    const previous = command.type === "edge" ? graph.edges.find((edge) => edge.id === command.edge.id)
      : command.type === "removeEdge" ? graph.edges.find((edge) => edge.id === command.id) : undefined;
    const result = await run(command);
    if (command.type === "edge") setUndo(previous ? { type: "edge", edge: previous } : { type: "removeEdge", id: command.edge.id });
    if (command.type === "removeEdge" && previous) setUndo({ type: "edge", edge: previous });
    return result;
  }
  function center(id: string) {
    if (!graph.nodes.some((node) => node.id === id)) return;
    autoFit.current = false;
    setSelection({ kind: "node", id });
    if (scope && !scope.has(id)) {
      pendingCenter.current = id; setFocusRoot(id); setNodeFilter("All types"); setStatusFilter("All statuses"); return;
    }
    const node = flow.current?.getNode(id);
    if (!node) return;
    void flow.current?.fitView({ nodes: [{ id }], padding: 0.6, maxZoom: 1.2 });
  }
  function fit() {
    autoFit.current = true;
    void flow.current?.fitView({ padding: 0.18, maxZoom: 1 });
  }
  function selectItem(item: { kind: "node" | "edge"; id: string }) {
    if (document.activeElement instanceof HTMLElement) previousFocus.current = document.activeElement;
    setSelection(item);
  }
  function closeInspector() {
    setSelection(null);
    requestAnimationFrame(() => previousFocus.current?.focus());
  }
  async function autoLayout() {
    if (Object.keys(graph.positions).length && !window.confirm("Replace manually saved positions with an automatic layout?")) return;
    try {
      await run({ type: "positions", positions: layoutGraph(graph, true) });
      setDrag({});
      requestAnimationFrame(() => void flow.current?.fitView());
    } catch { setError("Layout could not be saved."); }
  }
  async function example() {
    setBusy(true); setError("");
    try {
      fitRequested.current = true; autoFit.current = true;
      await registerOrdersExample();
      await run({ type: "example", graph: ordersDemoGraph() });
    } catch { setError("The fictional example could not be loaded."); } finally { setBusy(false); }
  }
  async function paymentsExample() {
    setBusy(true); setError("");
    try {
      fitRequested.current = true; autoFit.current = true;
      const version = await registerPaymentsExample();
      await run({ type: "example", graph: paymentGraph(version) });
    } catch { setError("The payment example could not be loaded."); } finally { setBusy(false); }
  }
  return <>
    <PageHeading title="Dependencies" description="Map upstream APIs to downstream services and workflows." />
    <section ref={stage} className={"graph-stage" + (fullscreen ? " graph-fullscreen" : "")} aria-label="Dependency workspace"
      onKeyDown={(event) => {
        if (!fullscreen || event.key !== "Tab" || document.querySelector("dialog[open]")) return;
        const items = Array.from(stage.current?.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), summary, [tabindex='0']") || [])
          .filter((item) => item.getClientRects().length > 0);
        if (!items.length) return;
        if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items.at(-1)?.focus(); }
        else if (!event.shiftKey && document.activeElement === items.at(-1)) { event.preventDefault(); items[0].focus(); }
      }}>
    <div className="dependency-toolbar">
      <div className="graph-primary-actions">
      <button className="button primary" disabled={loading} onClick={() => setDialog("node")}><CirclePlus size={16} /> Add component</button>
      <button className="button secondary" disabled={!graph.nodes.length} onClick={() => setDialog("edge")}><Link2 size={16} /> Register dependency</button>
      </div>
      <div className="graph-view-actions" aria-label="Graph controls">
      <button className="graph-tool" title="Auto layout" aria-label="Auto layout" disabled={!graph.nodes.length} onClick={() => void autoLayout()}><LayoutGrid size={17} /></button>
      <button className="graph-tool" title="Fit view" aria-label="Fit view" disabled={!graph.nodes.length} onClick={fit}><Scan size={17} /></button>
      <button className="graph-tool" title="Focus selected" aria-label="Focus selected" disabled={!selection || selection.kind !== "node"} onClick={() => selection?.kind === "node" && center(selection.id)}><Crosshair size={17} /></button>
      <button className="graph-tool" title="Undo relationship change" aria-label="Undo relationship change" disabled={!undo} onClick={() => { if (undo) void run(undo).then(() => setUndo(undefined)).catch(() => setError("Undo could not be saved.")); }}><Undo2 size={17} /></button>
      <button ref={fullscreenButton} className="graph-tool" title={fullscreen ? "Exit fullscreen" : "Fullscreen"} aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"} aria-pressed={fullscreen} onClick={() => setFullscreen(!fullscreen)}>
        {fullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
      </div>
      <details className="examples-menu"><summary>Examples</summary><div className="examples-options">
      {!graph.nodes.some((node) => node.id === "demo-billing") && <button disabled={busy || loading} onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); void example(); }}>Load fictional example</button>}
      {!graph.nodes.some((node) => node.apiId === paymentDemoId) && <button disabled={busy || loading} onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); void paymentsExample(); }}>Load payment example</button>}
      {graph.nodes.some((node) => node.id === "demo-billing") && graph.nodes.some((node) => node.apiId === paymentDemoId) && <span>Examples already loaded</span>}
      </div></details>
    </div>
    {error && <p className="error-banner" role="alert">{error}</p>}
    <section className={"panel graph-panel compact-view-" + compactView}>
      <div className="panel-heading"><div><h2>Dependency graph</h2><p>{graph.nodes.length} components · {graph.edges.length} relationships</p>
        {graph.nodes.length > 250 && <button className="text-link" onClick={() => { setShowAll(!showAll); autoFit.current = true; fitRequested.current = true; }}>
          {showAll ? "Use focused view" : "Show all components"}</button>}
        {scope && <p>Focused view · up to 120 components</p>}</div>
        <div className="graph-filters">
          <label className="field">Find component<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search names" /></label>
          {search.trim() && <select aria-label="Center matching component" value="" onChange={(event) => center(event.target.value)}>
            <option value="">Choose match</option>{graph.nodes.filter((node) => node.label.toLowerCase().includes(search.toLowerCase())).slice(0, 50).map((node) =>
              <option key={node.id} value={node.id}>{node.label} · {node.type}</option>)}</select>}
          <select aria-label="Filter node type" value={nodeFilter} onChange={(event) => setNodeFilter(event.target.value)}>
            <option>All types</option>{nodeTypes.map((type) => <option key={type} value={type}>{labels[type]}</option>)}</select>
          <select aria-label="Filter dependency status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option>All statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}</select>
        </div>
      </div>
      <div className="compact-graph-switch" aria-label="Graph presentation">
        <button className="button secondary" aria-pressed={compactView === "list"} onClick={() => setCompactView("list")}>Relationship list</button>
        <button className="button secondary" aria-pressed={compactView === "graph"} onClick={() => setCompactView("graph")}>Interactive graph</button>
      </div>
      <div className={"graph-workspace" + (selectedNode || selectedEdge ? " has-inspector" : "")}>
        <div className="graph-canvas" ref={canvas}>
          {loading ? <p className="inline-message" role="status">Loading graph…</p> : nodes.length ? <ReactFlow<FlowNode, Edge>
            nodes={nodes} edges={flowEdges} nodeTypes={flowTypes} onNodesChange={onNodesChange} minZoom={0.15} maxZoom={2}
            onInit={(instance) => { flow.current = instance; if (fitRequested.current) requestAnimationFrame(() => { fitWorkspace(instance, canvas.current?.clientWidth || 0); fitRequested.current = false; }); }}
            onMoveStart={(event) => { if (event) autoFit.current = false; }}
            onNodeClick={(_, node) => selectItem({ kind: "node", id: node.id })}
            onEdgeClick={(_, edge) => selectItem({ kind: "edge", id: edge.id })}
            onPaneClick={() => setSelection(null)}
            onNodeDragStop={(_, node, dragged) => void savePositions(dragged.length ? dragged : [node])}
            onSelectionDragStop={(_, dragged) => void savePositions(dragged)}
            isValidConnection={(connection) => {
              if (!connection.source || !connection.target) return false;
              try {
                validateEdge(graph, { source: connection.source, target: connection.target, relationship: "PROVIDES_TO",
                  status: "INFERRED", evidence: "", userConfirmed: false });
                return true;
              } catch { return false; }
            }}
            onConnect={(connection) => {
              if (!connection.source || !connection.target) return;
              setConnection({ source: connection.source, target: connection.target }); setDialog("edge");
            }}>
            <Background variant={BackgroundVariant.Dots} gap={22} size={1.5} color="#cbd3e1" /><Controls showFitView={false} showInteractive={false} />
          </ReactFlow> : <div className="graph-empty"><span className="connection-icon"><GitBranch size={22} /></span>
            <h2>{graph.nodes.length ? "No matching components" : "No components yet"}</h2>
            <p>{graph.nodes.length ? "Adjust the filters to see the graph." : "Add a component or load the fictional example to begin."}</p></div>}
        </div>
        {(selectedNode || selectedEdge) && <aside ref={inspector} tabIndex={-1} className="graph-inspector inspector-open" aria-label="Graph details">
          <button className="button secondary inspector-close" onClick={closeInspector}><X size={15} /> Close details</button>
          <h2>Details</h2>
          {selectedNode ? <><span className="node-type-label">{labels[selectedNode.type]}</span><h3>{selectedNode.label}</h3>
            <p>{selectedNode.description || "No description provided."}</p>
            <p>Owner · {selectedNode.owner || "Unassigned"}</p><p>Criticality · {selectedNode.criticality || "UNSPECIFIED"}</p>
            {selectedNode.environment && <p>Environment · {selectedNode.environment}</p>}
            {!["API", "ENDPOINT"].includes(selectedNode.type) && <button className="button secondary" onClick={() => setDialog("editNode")}>Edit component</button>}
            {!["API", "ENDPOINT"].includes(selectedNode.type) && <button className="button danger" onClick={() => {
              if (window.confirm("Remove this component and its relationships?"))
                void run({ type: "removeNode", id: selectedNode.id }).then(() => setSelection(null)).catch(() => setError("Component could not be removed."));
            }}>Remove component</button>}
            {selectedNode.demonstration && <span className="demo-badge">Fictional example</span>}
            {selectedNode.apiId && <Link className="text-link" href={"/demo/apis/" + encodeURIComponent(selectedNode.apiId)}>View API versions</Link>}
            {selectedNode.type === "API" && <><strong>Imported endpoints</strong>
              <p>Containment from the specification. These are not consumer dependencies.</p>
              {graph.nodes.filter(n => n.type === "ENDPOINT" && n.apiId === selectedNode.apiId).map(n =>
                <button className="inspector-link" key={n.id} onClick={() => setSelection({ kind: "node", id: n.id })}>{n.label}</button>)}</>}
            <strong>Relationships</strong>
            {graph.edges.filter((edge) => edge.source === selectedNode.id || edge.target === selectedNode.id).map((edge) =>
              <button className="inspector-link" key={edge.id} onClick={() => setSelection({ kind: "edge", id: edge.id })}>
                {graph.nodes.find((node) => node.id === (edge.source === selectedNode.id ? edge.target : edge.source))?.label} · {edge.status}
              </button>)}
            {!graph.edges.some((edge) => edge.source === selectedNode.id || edge.target === selectedNode.id) && <p>No relationships recorded.</p>}
          </> : selectedEdge ? <><span className={"edge-status " + selectedEdge.status.toLowerCase()}>{selectedEdge.status}</span>
            <h3>{selectedEdge.relationship}</h3><p>{graph.nodes.find((node) => node.id === selectedEdge.source)?.label} → {graph.nodes.find((node) => node.id === selectedEdge.target)?.label}</p>
            <strong>Evidence</strong><p>{selectedEdge.evidence || (selectedEdge.userConfirmed ? "Explicit user confirmation" : "No evidence recorded")}</p>
            {selectedEdge.location && <p>Field · {selectedEdge.location.pointer}</p>}
            {selectedEdge.confidence && <p>Confidence: {selectedEdge.confidence}</p>}
            {selectedEdge.demonstration && <span className="demo-badge">Fictional example</span>}
            <button className="button secondary" onClick={() => setDialog("edit")}>Edit dependency</button>
            <Link className="text-link" href={"/demo/tests?dependency=" + encodeURIComponent(selectedEdge.id)}>Plan regression tests</Link>
          </> : <p>Select a component or relationship to inspect its details.</p>}
        </aside>}
      </div>
      <div className="graph-legend" aria-label="Graph legend"><span><i className="legend-line" /> Registered</span><span><i className="legend-line dashed" /> Inferred</span><span>Arrows point to consumers</span><span className="mobile-graph-hint">Pan to explore</span></div>
      <div className="mobile-relationships">
        <h3>Connected relationships</h3>
        {graph.edges.map(edge => <button key={edge.id} className="relationship-row" onClick={() => { setCompactView("graph"); selectItem({ kind: "edge", id: edge.id }); }}>
          <strong>{graph.nodes.find(n => n.id === edge.source)?.label}</strong>
          <span>↓ {edge.status}</span><strong>{graph.nodes.find(n => n.id === edge.target)?.label}</strong>
        </button>)}
        {!graph.edges.length && <p>No relationships registered.</p>}
      </div>
    </section>
    </section>
    {(dialog === "node" || dialog === "editNode") && <NodeDialog run={run} node={dialog === "editNode" ? selectedNode : undefined} close={() => setDialog(null)} />}
    {(dialog === "edge" || dialog === "edit") && <EdgeDialog graph={graph} run={editGraph} connection={connection} edge={dialog === "edit" ? selectedEdge : undefined} close={() => { setDialog(null); setConnection(undefined); setSelection(null); }} />}
  </>;
}
