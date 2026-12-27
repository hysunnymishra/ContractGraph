import { ApiDetails } from "@/features/intelligence/api-details";

export default async function ApiPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ApiDetails apiId={id} />;
}
