import { RegressionWorkspace } from "@/features/regression/workspace";

export default async function TestsPage({ searchParams }: { searchParams: Promise<{ comparison?: string; finding?: string; dependency?: string }> }) {
  const params = await searchParams;
  return <RegressionWorkspace comparisonId={params.comparison} findingId={params.finding} dependencyId={params.dependency} />;
}
