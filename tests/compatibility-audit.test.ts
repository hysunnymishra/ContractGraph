import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpecification, MAX_SPEC_BYTES } from "@/domain/openapi/import";
import { compareContracts } from "@/domain/openapi/compare";
import type { Compatibility } from "@/domain/openapi/types";

const fixture = (name: string) => readFileSync(new URL("./fixtures/compatibility/" + name, import.meta.url), "utf8");
const base = "/paths/~1items/get";
const response = base + "/responses/200/content/application~1json/schema";
const request = base + "/requestBody/content/application~1json/schema";
const obj = (properties: object, required: string[] = []) => ({ type: "object", properties, ...(required.length ? { required } : {}) });
const param = (name: string, required = false) => ({ name, in: "query", required, schema: { type: "string" } });
const parameterValue = (required: boolean) => ({ required, style: "form", explode: true, allowReserved: false, allowEmptyValue: false });
function spec(options: { request?: object; response?: object; parameters?: object[]; method?: string; path?: string; version?: string } = {}) {
  return {
    openapi: options.version || "3.0.3", info: { title: "Inventory API", version: "1" },
    paths: { [options.path || "/items"]: { [options.method || "get"]: {
      ...(options.parameters ? { parameters: options.parameters } : {}),
      ...(options.request ? { requestBody: { content: { "application/json": { schema: options.request } } } } : {}),
      responses: { "200": { description: "OK", content: { "application/json": { schema: options.response || { type: "string" } } } } },
    } } },
  };
}
const normalized = (value: unknown) => parseSpecification(JSON.stringify(value), "spec.json").contract;
const diff = (a: unknown, b: unknown) => compareContracts(normalized(a), normalized(b));

describe("realistic import fixtures", () => {
  it("rejects malformed OpenAPI 3.1 schema keywords", () => {
    expect(() => normalized(spec({ version: "3.1.0", response: { type: "not-a-type" } }))).toThrow("Invalid JSON Schema");
  });
  it("imports 3.0 YAML and 3.1 JSON with repeated and recursive local references", () => {
    const a = parseSpecification(fixture("orders-3.0.yaml"), "orders.yaml");
    const b = parseSpecification(fixture("orders-3.1.json"), "orders.json");
    expect(a.openapi).toBe("3.0.3");
    expect(b.openapi).toBe("3.1.0");
    expect(a.contract.facts.filter((f) => f.value.recursive)).toHaveLength(2);
    expect(b.contract.facts.filter((f) => f.value.recursive)).toHaveLength(2);
    expect(compareContracts(a.contract, b.contract)).toEqual([]);
    expect(a.contract.warnings?.length).toBeGreaterThan(0);
  });
  it.each([
    ["{", "bad.json", "valid JSON or YAML"],
    ["openapi: [", "bad.yaml", "valid JSON or YAML"],
    ['{"openapi":"2.0"}', "old.json", "Only OpenAPI"],
    ['{"openapi":"3.2.0"}', "new.json", "Only OpenAPI"],
    ['{"openapi":"3.0.3","info":{"title":"Missing"},"paths":{}}', "missing.json", "Invalid OpenAPI"],
    ['{"openapi":"3.0.3","info":{"title":42,"version":"1"},"paths":{}}', "wrong.json", "Invalid OpenAPI"],
  ])("rejects invalid document %s", (text, filename, message) => {
    expect(() => parseSpecification(text, filename)).toThrow(message);
  });
  it("rejects files over the documented size limit", () => {
    expect(() => parseSpecification(" ".repeat(MAX_SPEC_BYTES + 1), "large.json")).toThrow("5 MB");
  });
  it("reports missing local references", () => {
    expect(() => normalized(spec({ response: { $ref: "#/components/schemas/Missing" } }))).toThrow("Unresolved reference");
  });
});

type Scenario = {
  name: string; before: unknown; after: unknown; rule: string; classification: Compatibility;
  severity: "High" | "Medium" | "Low"; location: string; oldValue: unknown; newValue: unknown;
};
const scenarios: Scenario[] = [
  { name: "removed endpoint", before: spec(), after: { ...spec(), paths: {} }, rule: "surface.remove", classification: "BREAKING", severity: "High", location: "/paths/~1items", oldValue: {}, newValue: null },
  { name: "removed method", before: spec(), after: spec({ method: "post" }), rule: "surface.remove", classification: "BREAKING", severity: "High", location: base, oldValue: {}, newValue: null },
  { name: "added endpoint", before: { ...spec(), paths: {} }, after: spec(), rule: "surface.add", classification: "NON_BREAKING", severity: "Low", location: "/paths/~1items", oldValue: null, newValue: {} },
  { name: "removed parameter", before: spec({ parameters: [param("q")] }), after: spec(), rule: "parameter.remove", classification: "BREAKING", severity: "High", location: base + "/parameters/query:q", oldValue: parameterValue(false), newValue: null },
  { name: "optional parameter", before: spec(), after: spec({ parameters: [param("q")] }), rule: "parameter.optional.add", classification: "NON_BREAKING", severity: "Low", location: base + "/parameters/query:q", oldValue: null, newValue: parameterValue(false) },
  { name: "required parameter", before: spec(), after: spec({ parameters: [param("q", true)] }), rule: "parameter.required.add", classification: "BREAKING", severity: "High", location: base + "/parameters/query:q", oldValue: null, newValue: parameterValue(true) },
  { name: "removed response property", before: spec({ response: obj({ id: { type: "string" } }) }), after: spec({ response: obj({}) }), rule: "response.property.remove", classification: "BREAKING", severity: "High", location: response + "/properties/id", oldValue: { required: false, type: ["string"] }, newValue: null },
  { name: "optional response property", before: spec({ response: obj({}) }), after: spec({ response: obj({ id: { type: "string" } }) }), rule: "response.property.optional.add", classification: "NON_BREAKING", severity: "Low", location: response + "/properties/id", oldValue: null, newValue: { required: false, type: ["string"] } },
  { name: "response type replacement", before: spec({ response: { type: "string" } }), after: spec({ response: { type: "integer" } }), rule: "response.type.replace", classification: "BREAKING", severity: "High", location: response + "/type", oldValue: ["string"], newValue: ["integer"] },
  { name: "request type replacement", before: spec({ request: { type: "string" } }), after: spec({ request: { type: "integer" } }), rule: "request.type.replace", classification: "BREAKING", severity: "High", location: request + "/type", oldValue: ["string"], newValue: ["integer"] },
  { name: "request enum expansion", before: spec({ request: { type: "string", enum: ["a"] } }), after: spec({ request: { type: "string", enum: ["a", "b"] } }), rule: "request.enum.widen", classification: "NON_BREAKING", severity: "Low", location: request + "/enum", oldValue: ["a"], newValue: ["a", "b"] },
  { name: "response enum expansion", before: spec({ response: { type: "string", enum: ["a"] } }), after: spec({ response: { type: "string", enum: ["a", "b"] } }), rule: "response.enum.widen", classification: "BREAKING", severity: "High", location: response + "/enum", oldValue: ["a"], newValue: ["a", "b"] },
  { name: "request enum restriction", before: spec({ request: { type: "string", enum: ["a", "b"] } }), after: spec({ request: { type: "string", enum: ["a"] } }), rule: "request.enum.narrow", classification: "BREAKING", severity: "High", location: request + "/enum", oldValue: ["a", "b"], newValue: ["a"] },
  { name: "response enum restriction", before: spec({ response: { type: "string", enum: ["a", "b"] } }), after: spec({ response: { type: "string", enum: ["a"] } }), rule: "response.enum.narrow", classification: "REVIEW_REQUIRED", severity: "Medium", location: response + "/enum", oldValue: ["a", "b"], newValue: ["a"] },
];
describe("directional evidence", () => {
  it.each(scenarios)("$name", (scenario) => {
    const changes = diff(scenario.before, scenario.after);
    const change = changes.find((item) => item.ruleId === scenario.rule && item.location === scenario.location);
    expect(change).toMatchObject({ compatibility: scenario.classification, severity: scenario.severity, oldValue: scenario.oldValue, newValue: scenario.newValue });
    expect(change?.explanation.length).toBeGreaterThan(15);
    expect(diff(scenario.before, scenario.after)).toEqual(changes);
  });
  it("classifies required flags in each direction", () => {
    const optional = obj({ id: { type: "string" } });
    const required = obj({ id: { type: "string" } }, ["id"]);
    expect(diff(spec({ request: optional }), spec({ request: required }))[0].ruleId).toBe("request.required");
    expect(diff(spec({ response: required }), spec({ response: optional }))[0].ruleId).toBe("response.optional");
  });
  it("tracks nested object and array item changes", () => {
    const before = obj({ lines: { type: "array", items: obj({ sku: { type: "string" } }) } });
    const after = obj({ lines: { type: "array", items: obj({ sku: { type: "integer" } }) } });
    const [change] = diff(spec({ response: before }), spec({ response: after }));
    expect(change).toMatchObject({ location: response + "/properties/lines/items/properties/sku/type", ruleId: "response.type.replace", compatibility: "BREAKING" });
  });
  it.each(["allOf", "oneOf", "anyOf"])("requires review for %s changes", (keyword) => {
    const before = { [keyword]: [{ type: "string" }, { type: "integer" }] };
    const after = { [keyword]: [{ type: "string", minLength: 2 }, { type: "integer" }] };
    const changes = diff(spec({ response: before }), spec({ response: after }));
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.every((change) => change.compatibility === "REVIEW_REQUIRED" && change.ruleId === "schema.complex")).toBe(true);
    expect(diff(spec({ response: before }), spec({ response: { [keyword]: [...before[keyword]].reverse() } }))).toEqual([]);
  });
  it("surfaces unsupported schema keywords and reviews their changes", () => {
    const before = spec({ version: "3.1.0", request: { type: "object", dependentRequired: { a: ["b"] } } });
    const after = spec({ version: "3.1.0", request: { type: "object", dependentRequired: { a: ["c"] } } });
    expect(normalized(before).warnings?.[0]).toContain("dependentRequired");
    expect(diff(before, after)[0]).toMatchObject({ ruleId: "schema.complex", compatibility: "REVIEW_REQUIRED" });
  });
  it("does not interpret the 3.0 nullable extension as a 3.1 type", () => {
    const before = spec({ version: "3.1.0", response: { type: "string" } });
    const after = spec({ version: "3.1.0", response: { type: "string", nullable: true } });
    expect(diff(before, after)[0]).toMatchObject({ compatibility: "REVIEW_REQUIRED", ruleId: "schema.complex" });
    expect(normalized(after).warnings?.[0]).toContain("nullable");
  });
});
