import { GuidedAnalysis } from "@/features/intelligence/guided-analysis";

export default async function AnalyzePage({ searchParams }: { searchParams: Promise<{ sample?: string }> }) {
  return <GuidedAnalysis autoSample={(await searchParams).sample === "payments"} />;
}
