import { ComparisonDetails } from "@/features/intelligence/comparison-details";

export default async function ComparisonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ finding?: string; tab?: string }> }) {
  const { id } = await params;
  const { finding, tab } = await searchParams;
  return <ComparisonDetails comparisonId={id} selectedFinding={finding} initialTab={tab} />;
}
