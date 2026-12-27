import { describe, expect, it } from "vitest";
import { parseSpecification } from "@/domain/openapi/import";
import { compareContracts } from "@/domain/openapi/compare";
import { customerSamples } from "@/data/customer-samples";

type Options = { request?: object; response?: object; parameters?: object[]; method?: string };
function document(options: Options = {}) {
  const operation = {
    ...(options.parameters ? { parameters: options.parameters } : {}),
    ...(options.request ? { requestBody: { required: true, content: { "application/json": { schema: options.request } } } } : {}),
    responses: { "200": { description: "OK", content: { "application/json": { schema: options.response || { type: "string" } } } } },
  };
  return { openapi: "3.0.3", info: { title: "Test API", version: "1" }, paths: { "/items": { [options.method || "get"]: operation } } };
}
function contract(doc: unknown) { return parseSpecification(JSON.stringify(doc), "test.json").contract; }
function compare(a: unknown, b: unknown) { return compareContracts(contract(a), contract(b)); }
const object = (properties: object, required: string[] = []) => ({ type: "object", properties, ...(required.length ? { required } : {}) });
const parameter = (name: string, required: boolean) => ({ name, in: "query", required, schema: { type: "string" } });

describe("directional contract comparison", () => {
  it("classifies removed and added endpoints", () => {
    const a = document();
    const b = { ...a, paths: {} };
    expect(compare(a, b)[0]).toMatchObject({ ruleId: "surface.remove", compatibility: "BREAKING" });
    expect(compare(b, a)[0]).toMatchObject({ ruleId: "surface.add", compatibility: "NON_BREAKING" });
  });
  it("detects removed HTTP methods", () => {
    expect(compare(document(), document({ method: "post" })).some((c) => c.ruleId === "surface.remove" && c.method === "get")).toBe(true);
  });
  it("classifies optional and removed response properties", () => {
    const a = document({ response: object({ id: { type: "string" } }) });
    const b = document({ response: object({ id: { type: "string" }, name: { type: "string" } }) });
    expect(compare(a, b)[0]).toMatchObject({ ruleId: "response.property.optional.add", compatibility: "NON_BREAKING" });
    expect(compare(b, a)[0]).toMatchObject({ ruleId: "response.property.remove", compatibility: "BREAKING" });
  });
  it("distinguishes required and optional request properties", () => {
    const a = document({ request: object({ id: { type: "string" } }) });
    const b = document({ request: object({ id: { type: "string" }, name: { type: "string" }, note: { type: "string" } }, ["name"]) });
    expect(compare(a, b).map((c) => c.ruleId)).toEqual(["request.property.required.add", "request.property.optional.add"]);
  });
  it("detects removed and required request parameters", () => {
    const a = document({ parameters: [parameter("a", false)] });
    const b = document({ parameters: [parameter("b", true)] });
    expect(compare(a, b).map((c) => c.ruleId)).toEqual(["parameter.remove", "parameter.required.add"]);
  });
  it("classifies incompatible response types and narrowed response enums", () => {
    expect(compare(document({ response: { type: "string" } }), document({ response: { type: "integer" } }))[0].compatibility).toBe("BREAKING");
    expect(compare(document({ response: { type: "string", enum: ["a", "b"] } }), document({ response: { type: "string", enum: ["a"] } }))[0].ruleId).toBe("response.enum.narrow");
  });
  it("uses request and response direction for enum and null changes", () => {
    const narrow = { type: "string", enum: ["a"] };
    const wide = { type: "string", enum: ["a", "b"] };
    expect(compare(document({ request: narrow }), document({ request: wide }))[0].compatibility).toBe("NON_BREAKING");
    expect(compare(document({ response: narrow }), document({ response: wide }))[0].compatibility).toBe("BREAKING");
    expect(compare(document({ request: { type: "string", nullable: true } }), document({ request: { type: "string", nullable: false } }))[0].compatibility).toBe("BREAKING");
    expect(compare(document({ response: { type: "string", nullable: true } }), document({ response: { type: "string", nullable: false } }))[0].compatibility).toBe("NON_BREAKING");
  });
  it("ignores property and enum ordering and unchanged documents", () => {
    const a = document({ response: object({ id: { type: "string", enum: ["b", "a"] }, name: { type: "string" } }) });
    const b = document({ response: object({ name: { type: "string" }, id: { enum: ["a", "b"], type: "string" } }) });
    expect(compare(a, a)).toEqual([]);
    expect(compare(a, b)).toEqual([]);
  });
  it("records evidence and review rules for constraints", () => {
    const changes = compare(document({ response: { type: "string", minLength: 2 } }), document({ response: { type: "string", minLength: 3 } }));
    expect(changes[0]).toMatchObject({ compatibility: "REVIEW_REQUIRED", severity: "Medium", oldValue: 2, newValue: 3, ruleId: "schema.constraint" });
    expect(changes[0].location).toContain("/responses/200/");
  });
  it("detects required bodies and removed response statuses", () => {
    expect(compare(document(), document({ request: { type: "string" } }))[0].ruleId).toBe("body.required.add");
    const before = document();
    const after = document();
    const responses = before.paths["/items"].get?.responses;
    expect(responses).toBeDefined();
    const withStatus = { ...before, paths: { "/items": { get: {
      responses: { ...responses, "404": { description: "Not found" } },
    } } } };
    expect(compare(withStatus, after).some((change) => change.ruleId === "response.remove")).toBe(true);
  });
  it("recognizes integer as a subtype of number", () => {
    expect(compare(document({ response: { type: "number" } }), document({ response: { type: "integer" } }))[0].compatibility).toBe("NON_BREAKING");
    expect(compare(document({ request: { type: "number" } }), document({ request: { type: "integer" } }))[0].compatibility).toBe("BREAKING");
  });
  it("resolves local references and terminates circular schemas", () => {
    const doc = { ...document({ response: { $ref: "#/components/schemas/Node" } }), components: {
      schemas: { Node: object({ name: { type: "string" }, child: { $ref: "#/components/schemas/Node" } }) },
    } };
    const normalized = contract(doc);
    expect(normalized.facts.some((fact) => fact.value.recursive === true)).toBe(true);
    expect(compareContracts(normalized, normalized)).toEqual([]);
    expect(() => contract(document({ response: { $ref: "#/missing" } }))).toThrow("Unresolved reference");
    expect(() => contract(document({ response: { $ref: "https://example.com/schema" } }))).toThrow("External references");
  });
});

describe("OpenAPI import", () => {
  it("rejects invalid documents and unsupported versions", () => {
    expect(() => contract({ openapi: "3.0.3", info: {} })).toThrow("Invalid OpenAPI");
    expect(() => contract({ ...document(), openapi: "2.0" })).toThrow("Only OpenAPI");
    expect(() => parseSpecification("{", "bad.json")).toThrow("valid JSON or YAML");
  });
  it("imports JSON and YAML for supported versions", () => {
    expect(parseSpecification(customerSamples[0].text, "customer.json")).toMatchObject({ title: "Example Customer API", version: "1.0.0", openapi: "3.0.3" });
    const yaml = "openapi: 3.1.0\ninfo:\n  title: Test API\n  version: '1'\npaths: {}\n";
    expect(parseSpecification(yaml, "test.yaml")).toMatchObject({ title: "Test API", openapi: "3.1.0" });
  });
  it("demonstrates all three classifications", () => {
    const changes = compareContracts(...customerSamples.map((sample) => parseSpecification(sample.text, sample.filename).contract) as [ReturnType<typeof contract>, ReturnType<typeof contract>]);
    expect(new Set(changes.map((c) => c.compatibility))).toEqual(new Set(["BREAKING", "REVIEW_REQUIRED", "NON_BREAKING"]));
  });
});
