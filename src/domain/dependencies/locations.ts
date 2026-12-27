import type { Fact } from "../openapi/types";
import type { ContractLocation } from "./model";

const decode = (part: string) => part.replace(/~1/g, "/").replace(/~0/g, "~");
export function locationFromFact(apiId: string, versionId: string, fact: Fact): ContractLocation | undefined {
  if (!["schema", "property"].includes(fact.kind) || fact.direction === "neutral" || fact.uncertain) return undefined;
  const parts = fact.location.split("/");
  const response = parts.indexOf("responses");
  const content = parts.indexOf("content");
  return { apiId, versionId, path: fact.path, method: fact.method.toLowerCase(), direction: fact.direction,
    ...(response >= 0 && parts[response + 1] ? { status: decode(parts[response + 1]) } : {}),
    ...(content >= 0 && parts[content + 1] ? { media: decode(parts[content + 1]) } : {}), pointer: fact.location };
}
