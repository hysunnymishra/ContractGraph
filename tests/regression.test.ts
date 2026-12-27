import { describe, expect, it } from "vitest";
import { mkdir, writeFile } from "node:fs/promises";
import { createSpecVersion } from "../src/domain/openapi/import";
import { compareContracts } from "../src/domain/openapi/compare";
import type { Comparison, SpecVersion } from "../src/domain/openapi/types";
import { emptyGraph } from "../src/domain/dependencies/model";
import { paymentGraph, paymentSpecs, paymentDemoId } from "../src/data/payments-demo";
import { coverage, expectationsFor, generatePlan, isOutdated } from "../src/domain/regression/planner";
import { accepts, syntheticValue } from "../src/domain/regression/fixtures";
import { exportPlan, safeArchive } from "../src/domain/regression/export";

async function demo() {
  const [original, proposed] = await Promise.all(paymentSpecs.map((s, i) => createSpecVersion(s, "demo-" + i + ".json", paymentDemoId, true)));
  const comparison: Comparison = { id: "demo-comparison", apiId: paymentDemoId, apiName: "Fictional payments",
    fromId: original.id, toId: proposed.id, fromVersion: original.version, toVersion: proposed.version,
    createdAt: "2026-01-01", changes: compareContracts(original.contract, proposed.contract) };
  const graph = paymentGraph(original);
  return { original, proposed, comparison, graph };
}
function planFor(data: Awaited<ReturnType<typeof demo>>, withConsumers = true) {
  return generatePlan({ ...data, selected: data.comparison.changes.map((c) => c.id),
    consumers: withConsumers ? expectationsFor(data.graph, data.comparison) : [], id: "plan", createdAt: "2026-01-01" }).plan;
}
async function versions(oldSchema: object, newSchema: object, direction: "request" | "response") {
  const spec = (schema: object) => JSON.stringify({ openapi: "3.1.0", info: { title: "Example", version: "1" },
    paths: { "/items": { post: { ...(direction === "request" ? { requestBody: { content: { "application/json": { schema } } } } : {}),
      responses: { "200": { description: "OK", ...(direction === "response" ? { content: { "application/json": { schema } } } : {}) } } } } } });
  const original = await createSpecVersion(spec(oldSchema), "a.json", "api");
  const proposed = await createSpecVersion(spec(newSchema), "b.json", "api");
  const comparison: Comparison = { id: "cmp", apiId: "api", apiName: "Example", fromId: original.id, toId: proposed.id,
    fromVersion: "1", toVersion: "2", createdAt: "2026-01-01", changes: compareContracts(original.contract, proposed.contract) };
  return { original, proposed, comparison, graph: emptyGraph() };
}
const object = (properties: object, required: string[] = []) => ({ type: "object", properties, required });
describe("regression planning", () => {
  it("requires an explicit expectation for an optional removed response field", async () => {
    const data = await demo();
    const plan = planFor(data);
    const removed = plan.cases.find((c) => c.ruleId === "response.property.remove");
    expect(removed?.generationStatus).toBe("GENERATED");
    expect(removed?.fixture?.candidate).toEqual({});
    expect(plan.cases.some((c) => c.generationStatus === "MANUAL_REVIEW_REQUIRED")).toBe(true);
    expect(planFor(data, false).cases.find((c) => c.ruleId === "response.property.remove")?.generationStatus).toBe("MANUAL_REVIEW_REQUIRED");
    expect(planFor(data)).toEqual(plan);
    expect(plan.coverage.generated + plan.coverage.manual).toBe(plan.coverage.selected);
    expect(isOutdated(plan, data.comparison, data.proposed.id)).toBe(false);
    expect(isOutdated(plan, data.comparison, "new-version")).toBe(true);
    expect(isOutdated(plan, undefined)).toBe(true);
    expect(coverage([], [], ["excluded"]).percent).toBe(0);
    if (process.env.CG_EXPORT_DIR) {
      const dir = process.env.CG_EXPORT_DIR;
      await mkdir(dir, { recursive: true });
      const files = exportPlan(plan).files;
      for (const file of files) await writeFile(dir + "/" + file.path, file.content);
      await writeFile(dir + ".zip", safeArchive(files));
    }
  });
  it("generates required removed fields without a consumer", async () => {
    const data = await versions(object({ value: { type: "string" } }, ["value"]), object({}), "response");
    expect(planFor(data).cases.find((c) => c.ruleId === "response.property.remove")?.generationStatus).toBe("GENERATED");
  });
  it.each([
    ["response", { type: "string" }, { type: "integer" }],
    ["request", { type: "string", minLength: 1 }, { type: "string", minLength: 4 }],
    ["response", { type: "number", maximum: 5 }, { type: "number", maximum: 10 }],
    ["request", { type: "string", enum: ["active", "pending"] }, { type: "string", enum: ["active"] }],
    ["response", { type: "string" }, { type: ["string", "null"] }],
    ["response", { type: "array", items: { type: "string" } }, { type: "array", items: { type: "integer" } }],
    ["response", object({ nested: object({ value: { type: "string" } }, ["value"]) }), object({ nested: object({}) })],
    ["request", object({}), object({ value: { type: "string" } }, ["value"])],
  ] as const)("plans %s changes directionally", async (direction, before, after) => {
    const data = await versions(object({ value: before }, ["value"]), object({ value: after }, ["value"]), direction);
    expect(planFor(data).cases.some((c) => c.generationStatus === "GENERATED")).toBe(true);
  });
  it("does not invent tests for composition or recursive references", async () => {
    const data = await versions({ oneOf: [{ type: "string" }, { type: "integer" }] }, { oneOf: [{ type: "string" }, { type: "boolean" }] }, "response");
    expect(planFor(data).cases.every((c) => c.generationStatus === "MANUAL_REVIEW_REQUIRED")).toBe(true);
    const recursive: SpecVersion = { ...data.original, contract: { facts: data.original.contract.facts.map((f) => ({ ...f, uncertain: true })) } };
    expect(planFor({ ...data, original: recursive }).coverage.generated).toBe(0);
  });
  it("bounds fixtures and validates constraints", () => {
    expect(syntheticValue({ type: "string", minLength: 1000 })).toBeUndefined();
    expect(syntheticValue({ type: ["string", "null"] })).toBe("x");
    expect(accepts([1, 2], { type: "array", items: { type: "integer" }, maxItems: 1 })).toBe(false);
    expect(accepts({ a: 2 }, { type: "object", required: ["b"] })).toBe(false);
  });
  it("exports fixed templates and rejects unsafe archive paths", async () => {
    const plan = planFor(await demo());
    plan.cases[0].path = "../../private/secret";
    plan.cases[0].findingId = '"); throw new Error("injected"); //';
    const files = exportPlan(plan).files;
    expect(files.map((f) => f.content).join("")).not.toContain("injected");
    expect(files.map((f) => f.content).join("")).not.toContain("../../private");
    expect(safeArchive(files).length).toBeGreaterThan(0);
    for (const path of ["../x", "/tmp/x", "a\\b", "a..b"]) expect(() => safeArchive([{ path, content: "" }])).toThrow();
    expect(() => safeArchive([{ path: "A", content: "" }, { path: "a", content: "" }])).toThrow();
  });
});

describe("schema boundary safety", () => {
  it("rejects missing references before planning", async () => {
    await expect(versions({ $ref: "#/components/schemas/Missing" }, { type: "string" }, "response")).rejects.toThrow(/Unresolved reference/);
  });
  it("requires manual review for real recursive schemas", async () => {
    const recursive = (type: string) => JSON.stringify({ openapi: "3.1.0", info: { title: "Recursive", version: "1" },
      paths: { "/tree": { get: { responses: { "200": { description: "OK", content: { "application/json": { schema: { $ref: "#/components/schemas/Tree" } } } } } } } },
      components: { schemas: { Tree: { type: type === "string" ? "object" : ["object", "null"], properties: { value: { type: "string" }, child: { $ref: "#/components/schemas/Tree" } } } } } });
    const original = await createSpecVersion(recursive("string"), "a.json", "api");
    const proposed = await createSpecVersion(recursive("integer"), "b.json", "api");
    const comparison: Comparison = { id: "recursive", apiId: "api", apiName: "Tree", fromId: original.id, toId: proposed.id,
      fromVersion: "1", toVersion: "2", createdAt: "2026-01-01", changes: compareContracts(original.contract, proposed.contract) };
    const plan = generatePlan({ original, proposed, comparison, graph: emptyGraph(), selected: comparison.changes.map((c) => c.id),
      consumers: [], id: "p", createdAt: "2026-01-01" }).plan;
    expect(plan.coverage.generated).toBe(0);
    expect(plan.coverage.manual).toBeGreaterThan(0);
  });
  it("treats enum widening differently for requests and responses", async () => {
    const old = { type: "string", enum: ["active"] };
    const next = { type: "string", enum: ["active", "pending"] };
    const request = planFor(await versions(old, next, "request"));
    const response = planFor(await versions(old, next, "response"));
    expect(request.cases[0].ruleId).toBe("request.enum.widen");
    expect(request.cases[0].generationStatus).toBe("MANUAL_REVIEW_REQUIRED");
    expect(response.cases[0].fixture?.candidate).toBe("pending");
    expect(response.cases[0].generationStatus).toBe("GENERATED");
  });
});
