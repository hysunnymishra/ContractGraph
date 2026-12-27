import { describe, expect, it } from "vitest";
import { evidenceValue } from "@/domain/openapi/evidence-presentation";
import type { Change } from "@/domain/openapi/types";

const change: Change = { id: "c", category: "property", ruleId: "response.property.remove", compatibility: "BREAKING",
  severity: "High", location: "/paths/~1payments/post/responses/200/content/application~1json/schema/properties/receipt",
  oldValue: { type: ["string"], required: true }, newValue: null, explanation: "", path: "/payments", method: "post" };
describe("evidence presentation", () => {
  it("distinguishes removed and added properties from missing values", () => {
    expect(evidenceValue(change, "original")).toBe("Required string");
    expect(evidenceValue(change, "updated")).toBe("Removed");
    expect(evidenceValue({ ...change, ruleId: "response.property.optional.add", oldValue: null }, "original")).toBe("Not present");
    expect(evidenceValue({ ...change, ruleId: "schema.constraint", category: "schema" }, "updated")).toBe("Unavailable");
    expect(evidenceValue({ ...change, ruleId: "response.null.remove", category: "schema" }, "updated")).toBe("Unavailable");
  });
  it("distinguishes explicit null and nullable schemas", () => {
    expect(evidenceValue({ ...change, ruleId: "schema.constraint", newValue: { const: null } }, "updated")).toBe("Explicit null");
    expect(evidenceValue({ ...change, ruleId: "schema.constraint", newValue: { type: ["string", "null"] } }, "updated")).toBe("string or null (nullable)");
  });
});
