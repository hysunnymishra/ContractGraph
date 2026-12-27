import type { Change, Json } from "./types";

export function evidenceValue(change: Change, side: "original" | "updated"): string {
  const value = side === "original" ? change.oldValue : change.newValue;
  // Presence rules establish absence independently of the normalized value.
  if (side === "original" && change.ruleId.endsWith(".add")) return "Not present";
  if (side === "updated" && change.ruleId.endsWith(".remove") &&
    ["property", "endpoint", "operation", "parameter", "body", "response", "media"].includes(change.category)) return "Removed";
  if (value === null) return "Unavailable";
  return describeSchema(value);
}

function describeSchema(value: Json): string {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    const types = value.type;
    const type = Array.isArray(types) ? types.join(" or ") : typeof types === "string" ? types : undefined;
    if (type) return (value.required === true ? "Required " : "") + type +
      (Array.isArray(types) && types.includes("null") && types.length > 1 ? " (nullable)" : "");
    if ("const" in value && value.const === null) return "Explicit null";
    return "Schema";
  }
  if (Array.isArray(value)) return value.join(" or ");
  return value === "null" ? "Explicit null type" : String(value);
}
