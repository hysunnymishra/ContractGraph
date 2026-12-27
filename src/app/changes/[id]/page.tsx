import { ComparisonDetails } from "@/features/intelligence/comparison-details";

export default async function ComparisonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ finding?: string }> }) {
  const { id } = await params;
  const { finding } = await searchParams;
  return <ComparisonDetails comparisonId={id} selectedFinding={finding} />;
}
