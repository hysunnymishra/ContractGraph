export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type Direction = "request" | "response" | "neutral";
export type FactKind = "endpoint" | "operation" | "parameter" | "body" | "response" | "media" | "property" | "schema";
export type Fact = {
  location: string;
  kind: FactKind;
  direction: Direction;
  path: string;
  method: string;
  value: { [key: string]: Json };
  uncertain?: boolean;
};
export type Contract = { facts: Fact[]; warnings?: string[] };
export type Compatibility = "BREAKING" | "REVIEW_REQUIRED" | "NON_BREAKING";
export type Change = {
  id: string;
  category: string;
  severity: "High" | "Medium" | "Low";
  compatibility: Compatibility;
  location: string;
  oldValue: Json;
  newValue: Json;
  explanation: string;
  ruleId: string;
  path: string;
  method: string;
};
export type SpecVersion = {
  id: string;
  apiId: string;
  version: string;
  title: string;
  openapi: string;
  importedAt: string;
  filename: string;
  hash: string;
  validation: "Valid";
  contract: Contract;
  demonstration?: boolean;
};
export type Comparison = {
  id: string;
  apiId: string;
  apiName: string;
  fromId: string;
  toId: string;
  fromVersion: string;
  toVersion: string;
  createdAt: string;
  changes: Change[];
  warnings?: string[];
};
export function countChanges(changes: Change[]) {
  return {
    breaking: changes.filter((item) => item.compatibility === "BREAKING").length,
    review: changes.filter((item) => item.compatibility === "REVIEW_REQUIRED").length,
    nonBreaking: changes.filter((item) => item.compatibility === "NON_BREAKING").length,
  };
}
