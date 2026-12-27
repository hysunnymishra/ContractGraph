import { DependencyWorkspace } from "@/features/dependencies/dependency-workspace";

export default async function DependenciesPage({ searchParams }: { searchParams: Promise<{ node?: string; edge?: string }> }) {
  const { node, edge } = await searchParams;
  return <DependencyWorkspace initialNode={node} initialEdge={edge} />;
}
