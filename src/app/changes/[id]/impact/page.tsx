import { ImpactReport } from "@/features/dependencies/impact-report";

export default async function ImpactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ImpactReport comparisonId={id} />;
}
