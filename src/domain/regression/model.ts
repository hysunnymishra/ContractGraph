import type { Json } from "../openapi/types";

export type ConsumerExpectation = {
  id: string; dependencyId: string; serviceId: string; requiresPresence: boolean;
};
export type TestFixture = { synthetic: true; baseline: Json; candidate: Json };
export type TestAssertion = { kind: "value"; schema: Record<string, Json>; candidateSchema: Record<string, Json>; requiresPresence: boolean };
export type RegressionTestCase = {
  id: string; apiId: string; fromId: string; toId: string; findingId: string; ruleId: string;
  method: string; path: string; direction: "request" | "response" | "neutral"; status?: string;
  location: string; title: string; affectedServices: string[]; expectedBehavior: string; consumers: ConsumerExpectation[]; severity: "High" | "Medium" | "Low";
  generationStatus: "GENERATED" | "MANUAL_REVIEW_REQUIRED"; limitations: string[];
  assertion?: TestAssertion; fixture?: TestFixture; kind: "CONSUMER" | "PROVIDER" | "MANUAL";
};
export type TestCoverageSummary = {
  selected: number; generated: number; manual: number; excluded: number; services: number; cases: number; percent: number;
};
export type RegressionTestPlan = {
  id: string; formatVersion: 1; comparisonId: string; apiId: string; fromId: string; toId: string;
  createdAt: string; selectedFindingIds: string[]; excludedFindingIds: string[]; cases: RegressionTestCase[];
  coverage: TestCoverageSummary; demonstration?: boolean;
};
export type TestGenerationResult = { plan: RegressionTestPlan };
export type TestExport = { files: { path: string; content: string }[] };
