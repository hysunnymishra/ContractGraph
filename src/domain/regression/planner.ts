import type { Change, Comparison, Fact, Json, SpecVersion } from "../openapi/types";
import type { DependencyGraph } from "../dependencies/model";
import { analyzeImpact } from "../dependencies/impact";
import { accepts, syntheticValue, type Shape } from "./fixtures";
import type { ConsumerExpectation, RegressionTestCase, RegressionTestPlan, TestGenerationResult } from "./model";

const keys = new Set(["type", "enum", "const", "required", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf", "minLength", "maxLength", "minItems", "maxItems", "uniqueItems", "minProperties", "maxProperties", "additionalProperties", "allowed"]);
const safeEnums = new Set(["active", "inactive", "pending", "completed", "failed", "success", "paid", "refunded", "authorized", "declined", "open", "closed", "true", "false"]);
const safeKey = (key: string) => !["constructor", "prototype"].includes(key) && /^[a-z][a-zA-Z0-9_]{0,39}$/.test(key) && !/secret|token|password|email|name|credential|auth|key|address|phone/i.test(key);
const decode = (s: string) => s.replace(/~1/g, "/").replace(/~0/g, "~");
function shapeAt(facts: Fact[], fact: Fact, depth = 0): Shape | undefined {
  if (depth > 10 || fact.uncertain || fact.value.recursive || fact.value.unsupported) return undefined;
  const shape: Shape = {};
  for (const [key, value] of Object.entries(fact.value)) {
    if (!keys.has(key)) return undefined;
    if (["exclusiveMinimum", "exclusiveMaximum"].includes(key) && typeof value !== "number") return undefined;
    if (key === "enum" || key === "const") {
      const values = Array.isArray(value) && key === "enum" ? value : [value];
      if (values.some((v) => typeof v === "string" ? !safeEnums.has(v) : v !== null && typeof v !== "number" && typeof v !== "boolean")) return undefined;
    }
    if (key !== "required") shape[key] = value;
  }
  const prefix = fact.location + "/properties/";
  const children = facts.filter((f) => f.location.startsWith(prefix) && !f.location.slice(prefix.length).includes("/"));
  if (children.length) {
    const properties: Shape = {};
    const required: string[] = [];
    for (const child of children) {
      const key = decode(child.location.slice(prefix.length));
      if (!safeKey(key)) return undefined;
      const sub = shapeAt(facts, child, depth + 1);
      if (!sub) return undefined;
      properties[key] = sub;
      if (child.value.required === true) required.push(key);
    }
    shape.properties = properties;
    shape.required = required.sort();
  }
  const item = facts.find((f) => f.location === fact.location + "/items");
  if (item) {
    const sub = shapeAt(facts, item, depth + 1);
    if (!sub) return undefined;
    shape.items = sub;
  }
  return shape;
}

function fixture(shape: Shape, depth = 0): Json | undefined {
  if (depth > 10) return undefined;
  const properties = shape.properties;
  if (properties && typeof properties === "object" && !Array.isArray(properties)) {
    const result: Shape = {};
    for (const key of Object.keys(properties).sort()) {
      const child = properties[key];
      if (!child || typeof child !== "object" || Array.isArray(child)) return undefined;
      const value = fixture(child, depth + 1);
      if (value === undefined) return undefined;
      result[key] = value;
    }
    return result;
  }
  if (shape.items && typeof shape.items === "object" && !Array.isArray(shape.items)) {
    const count = typeof shape.minItems === "number" ? Math.max(1, Math.ceil(shape.minItems)) : 1;
    if (count > 8 || typeof shape.maxItems === "number" && shape.maxItems < count || shape.uniqueItems === true && count > 1) return undefined;
    const item = fixture(shape.items, depth + 1);
    return item === undefined ? undefined : Array.from({ length: count }, () => item);
  }
  const { properties: _p, items: _i, required: _r, ...flat } = shape;
  void _p; void _i; void _r;
  return syntheticValue(flat);
}

// Search a bounded set of synthetic boundary values for a directional counterexample.
function witness(accepted: Shape, rejected: Shape): Json | undefined {
  const values: Json[] = [null, false, true, 0, 1, -1, 0.5, "", "x", [], {}];
  for (const shape of [accepted, rejected]) {
    const sample = fixture(shape);
    if (sample !== undefined) values.push(sample);
    if (Array.isArray(shape.enum)) values.push(...shape.enum);
    if ("const" in shape) values.push(shape.const);
    for (const key of ["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf"]) {
      const n = shape[key];
      if (typeof n === "number" && Number.isFinite(n)) values.push(n, n - 1, n + 1, n - 0.5, n + 0.5);
    }
    for (const key of ["minLength", "maxLength"]) {
      const n = shape[key];
      if (typeof n === "number") for (const length of [n - 1, n, n + 1])
        if (Number.isInteger(length) && length >= 0 && length <= 256) values.push("x".repeat(length));
    }
  }
  return values.find((v) => accepts(v, accepted) && !accepts(v, rejected));
}

function findFact(version: SpecVersion, change: Change): Fact | undefined {
  return version.contract.facts.filter((f) => change.location === f.location || change.location.startsWith(f.location + "/"))
    .sort((a, b) => b.location.length - a.location.length)[0];
}
function directionOf(change: Change, fact?: Fact): RegressionTestCase["direction"] {
  return fact?.direction || (change.ruleId.startsWith("request.") || change.ruleId.startsWith("parameter.") ? "request" :
    change.ruleId.startsWith("response.") ? "response" : "neutral");
}
export function coverage(cases: RegressionTestCase[], selected: string[], excluded: string[]) {
  const generated = new Set(cases.filter((c) => c.generationStatus === "GENERATED").map((c) => c.findingId));
  const manual = selected.filter((id) => !generated.has(id)).length;
  return { selected: selected.length, generated: generated.size, manual, excluded: excluded.length,
    services: new Set(cases.flatMap((c) => c.affectedServices)).size,
    cases: cases.filter((c) => c.generationStatus === "GENERATED").length,
    percent: selected.length ? Math.round(generated.size / selected.length * 100) : 0 };
}

export function expectationsFor(graph: DependencyGraph, comparison: Comparison): ConsumerExpectation[] {
  const impacts = analyzeImpact(graph, comparison);
  return [...new Map(impacts.flatMap((i) => i.evidence.filter((e) => e.location && e.userConfirmed)
    .map((e) => [e.id, { id: e.id, dependencyId: e.id, serviceId: e.target, requiresPresence: true }] as const))).values()];
}

export function generatePlan(input: {
  comparison: Comparison; original: SpecVersion; proposed: SpecVersion; graph: DependencyGraph;
  selected: string[]; consumers: ConsumerExpectation[]; id: string; createdAt: string; demonstration?: boolean;
}): TestGenerationResult {
  const { comparison: c, original, proposed, graph } = input;
  if (original.id !== c.fromId || proposed.id !== c.toId || original.apiId !== c.apiId || proposed.apiId !== c.apiId)
    throw new Error("Contract versions do not match the comparison.");
  const selected = c.changes.filter((f) => input.selected.includes(f.id)).map((f) => f.id);
  const excluded = c.changes.filter((f) => !selected.includes(f.id)).map((f) => f.id);
  const impacts = analyzeImpact(graph, c);
  const cases: RegressionTestCase[] = [];
  for (const [index, change] of c.changes.entries()) {
    if (!selected.includes(change.id)) continue;
    const before = findFact(original, change);
    const after = findFact(proposed, change);
    const direction = directionOf(change, before || after);
    const relevant = input.consumers.filter((e) => impacts.some((i) => i.finding.id === change.id && i.node.id === e.serviceId &&
      i.evidence.some((edge) => edge.id === e.dependencyId && edge.userConfirmed && edge.location)));
    const base: RegressionTestCase = {
      id: c.id + ":case:" + index, apiId: c.apiId, fromId: c.fromId, toId: c.toId, findingId: change.id,
      ruleId: change.ruleId, method: change.method, path: change.path, direction, location: change.location,
      title: change.explanation, affectedServices: [...new Set(impacts.filter((i) => i.finding.id === change.id && i.node.type === "SERVICE").map((i) => i.node.id))].sort(),
      severity: change.severity, ...(change.location.match(/\/responses\/([^/]+)/)?.[1] ? { status: change.location.match(/\/responses\/([^/]+)/)?.[1] } : {}), consumers: relevant, expectedBehavior: "Preserve the original contract behavior.",
      generationStatus: "MANUAL_REVIEW_REQUIRED", kind: "MANUAL", limitations: [],
    };
    const manual = (reason: string) => { cases.push({ ...base, limitations: [reason] }); };
    if (change.compatibility === "NON_BREAKING") { manual("No regression assertion is justified by this non-breaking finding alone."); continue; }
    if (change.ruleId === "surface.remove") {
      manual("Verify the removed endpoint with a real provider or a sanitized contract integration test.");
      continue;
    }
    if (change.ruleId === "response.remove") {
      manual("Endpoint availability, status behavior and request handling require a real provider or integration harness."); continue;
    }
    if (change.ruleId === "parameter.required.add" || change.ruleId === "body.required.add") {
      manual("Verify the new required input against the actual request serialization and provider.");
      continue;
    }
    if (change.ruleId === "schema.complex" || before?.uncertain || after?.uncertain || direction === "neutral") {
      manual("The schema or direction cannot be established confidently from normalized facts."); continue;
    }
    const removed = change.ruleId === "response.property.remove";
    if (removed && before?.value.required !== true && !relevant.some((e) => e.requiresPresence)) {
      manual("The removed response property was optional and no selected consumer requires it."); continue;
    }
    if (!before || !after && !removed && change.ruleId !== "request.property.required.add") {
      manual("The affected schema is unavailable for a standalone fixture."); continue;
    }
    const oldShape = before ? shapeAt(original.contract.facts, before) : undefined;
    const newShape = after ? shapeAt(proposed.contract.facts, after) : undefined;
    // A property addition has no old field to validate. Validate its containing request object.
    if (change.ruleId === "request.property.required.add" && after) {
      const parentLocation = after.location.replace(/\/properties\/[^/]+$/, "");
      const oldParent = original.contract.facts.find((f) => f.location === parentLocation);
      const newParent = proposed.contract.facts.find((f) => f.location === parentLocation);
      const oldObject = oldParent && shapeAt(original.contract.facts, oldParent);
      const newObject = newParent && shapeAt(proposed.contract.facts, newParent);
      const value = oldObject && fixture(oldObject);
      if (!oldObject || !newObject || value === undefined) { manual("A bounded request object could not be generated."); continue; }
      cases.push({ ...base, kind: "PROVIDER", generationStatus: "GENERATED", expectedBehavior: "Previously valid requests remain accepted.",
        assertion: { kind: "value", schema: oldObject, candidateSchema: newObject, requiresPresence: true },
        fixture: { synthetic: true, baseline: value, candidate: value }, limitations: ["Validates a synthetic payload, not provider execution."] });
      continue;
    }
    if (!oldShape || !removed && !newShape) { manual("Unsupported schema keywords or recursion require a manually supplied test."); continue; }
    const baseline = fixture(oldShape);
    const candidate = removed ? null : newShape && fixture(newShape);
    if (baseline === undefined || candidate === undefined) { manual("A bounded synthetic fixture could not be generated."); continue; }
    if (!accepts(baseline, oldShape) || !removed && newShape && !accepts(candidate, newShape)) {
      manual("A valid bounded fixture could not be established."); continue;
    }
    let requestSample = baseline;
    let responseSample = candidate;
    if (!removed && newShape && change.compatibility === "BREAKING") {
      const example = direction === "request" ? witness(oldShape, newShape) : witness(newShape, oldShape);
      if (example === undefined) { manual("No bounded synthetic counterexample could be established for this change."); continue; }
      if (direction === "request") requestSample = example;
      else responseSample = example;
    }
    if (removed) {
      const property = decode(change.location.split("/properties/").at(-1) || "");
      if (!safeKey(property)) { manual("The original field name cannot be safely included in an exported test."); continue; }
      // Inspect the original field on a synthetic response object, including nullable values.
      const expected: Shape = { type: "object", properties: { [property]: oldShape }, required: [property] };
      cases.push({ ...base, kind: relevant.length ? "CONSUMER" : "PROVIDER", generationStatus: "GENERATED",
        expectedBehavior: "The response must retain the originally required value.",
        assertion: { kind: "value", schema: expected, candidateSchema: expected, requiresPresence: true },
        fixture: { synthetic: true, baseline: { [property]: baseline }, candidate: {} },
        limitations: ["For nested fields, replace the synthetic object with the relevant sanitized response section."] });
      continue;
    }
    const assertionShape = { ...oldShape };
    const candidateShape = direction === "request" && newShape ? newShape : assertionShape;
    cases.push({ ...base, kind: relevant.length ? "CONSUMER" : "PROVIDER", generationStatus: "GENERATED",
      expectedBehavior: direction === "request" ? "Previously valid requests remain accepted." : "Responses satisfy the original expectation.",
      assertion: { kind: "value", schema: oldShape, candidateSchema: candidateShape, requiresPresence: removed },
      fixture: { synthetic: true, baseline, candidate: direction === "request" ? requestSample : responseSample ?? null },
      limitations: ["Synthetic value check only. Verify the real integration separately."] });
  }
  return { plan: { id: input.id, formatVersion: 1, comparisonId: c.id, apiId: c.apiId, fromId: c.fromId, toId: c.toId,
    createdAt: input.createdAt, selectedFindingIds: selected, excludedFindingIds: excluded, cases,
    coverage: coverage(cases, selected, excluded), demonstration: input.demonstration } };
}

export function isOutdated(plan: RegressionTestPlan, comparison: Comparison | undefined, latestVersionId?: string) {
  return !comparison || comparison.fromId !== plan.fromId || comparison.toId !== plan.toId ||
    Boolean(latestVersionId && latestVersionId !== plan.toId);
}

// Kept exported for deterministic verification of generated fixtures.
export { accepts };
