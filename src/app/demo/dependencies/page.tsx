import { DependencyWorkspace } from "@/features/dependencies/dependency-workspace";

export default async function DependenciesPage({ searchParams }: { searchParams: Promise<{ node?: string; edge?: string; highlight?: string }> }) {
  const { node, edge, highlight } = await searchParams;
  return <DependencyWorkspace initialNode={node} initialEdge={edge} highlight={highlight} />;
}
