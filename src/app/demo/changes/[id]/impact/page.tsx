import { ImpactReport } from "@/features/dependencies/impact-report";

export default async function ImpactPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ finding?: string }> }) {
  const { id } = await params;
  const { finding } = await searchParams;
  return <ImpactReport comparisonId={id} initialFinding={finding} />;
}
