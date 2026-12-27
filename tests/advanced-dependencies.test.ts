import { describe, expect, it } from "vitest";
import { analyzeImpact, matchesLocation } from "@/domain/dependencies/impact";
import { applyGraphCommand, apiNodeId, endpointNodeId, emptyGraph, validateEdge, type ContractLocation, type DependencyEdge, type DependencyGraph, type DependencyNode } from "@/domain/dependencies/model";
import { createImpactReport, recommendations, reportMarkdown, sanitizeLabel } from "@/domain/dependencies/report";
import { layoutGraph } from "@/domain/dependencies/layout";
import { locationFromFact } from "@/domain/dependencies/locations";
import type { Change, Comparison } from "@/domain/openapi/types";

const pointer = "/paths/~1payments~1{id}/get/responses/200/content/application~1json/schema/properties";
const location: ContractLocation = { apiId: "payments", versionId: "v1", path: "/payments/{id}", method: "get",
  direction: "response", status: "200", media: "application/json", pointer: pointer + "/payment_status" };
const change: Change = { id: "c", category: "property", severity: "High", compatibility: "BREAKING",
  location: location.pointer, oldValue: { type: "string" }, newValue: null, ruleId: "response.property.remove",
  explanation: "An existing response property was removed.", path: location.path, method: "get" };
const comparison: Comparison = { id: "cmp", apiId: "payments", apiName: "Payments", fromId: "v1", toId: "v2",
  fromVersion: "1", toVersion: "2", createdAt: "2026-01-01T00:00:00Z", changes: [change] };
const endpoint = endpointNodeId("payments", "get", location.path);
const node = (id: string, type: DependencyNode["type"] = "SERVICE"): DependencyNode =>
  ({ id, type, label: id, description: "", createdAt: "", updatedAt: "" });
const edge = (id: string, source: string, target: string, field?: ContractLocation, status: DependencyEdge["status"] = "CONFIRMED"): DependencyEdge =>
  ({ id, source, target, location: field, status, relationship: "PROVIDES_TO", evidence: "Recorded", userConfirmed: status === "CONFIRMED", createdAt: "", updatedAt: "" });
const graph = (): DependencyGraph => ({ nodes: [node(apiNodeId("payments"), "API"), node(endpoint, "ENDPOINT"), node("a"), node("b"), node("c"), node("workflow", "WORKFLOW"), node("unrelated")],
  edges: [edge("field", endpoint, "a", location), edge("other", endpoint, "unrelated", { ...location, pointer: pointer + "/id" }),
    edge("ab", "a", "b"), edge("ac", "a", "c"), edge("bw", "b", "workflow"), edge("cw", "c", "workflow"),
    edge("cycle", "workflow", "a", undefined, "INFERRED")], positions: {} });

describe("field-level matching", () => {
  it("isolates methods, statuses, versions, media, direction and unrelated fields", () => {
    expect(matchesLocation(location, change, comparison)).toBe(true);
    for (const patch of [{ method: "post" }, { status: "404" }, { versionId: "v3" }, { apiId: "other" },
      { media: "text/plain" }, { direction: "request" as const }, { pointer: pointer + "/id" }])
      expect(matchesLocation({ ...location, ...patch }, change, comparison)).toBe(false);
    expect(matchesLocation(location, { ...change, method: "post" }, comparison)).toBe(false);
  });
  it("matches nested array properties and enclosing changes on pointer boundaries", () => {
    const nested = { ...location, pointer: pointer + "/items/items/properties/a~1b" };
    expect(matchesLocation(nested, { ...change, location: nested.pointer + "/type" }, comparison)).toBe(true);
    expect(matchesLocation(nested, { ...change, location: pointer + "/items" }, comparison)).toBe(true);
    expect(matchesLocation({ ...nested, pointer: nested.pointer + "c" }, { ...change, location: nested.pointer }, comparison)).toBe(false);
    expect(locationFromFact("payments", "v1", { kind: "property", direction: "response", path: location.path, method: "get", location: nested.pointer, value: {} })).toMatchObject({ status: "200", media: "application/json", pointer: nested.pointer });
  });
});
describe("advanced traversal", () => {
  it("deduplicates diamonds, bounds alternatives and terminates cycles", () => {
    const impacts = analyzeImpact(graph(), comparison);
    expect(impacts.map((item) => item.node.id).sort()).toEqual(["a", "b", "c", "workflow"]);
    expect(impacts.find((item) => item.node.id === "a")).toMatchObject({ direct: true, precision: "FIELD" });
    const workflow = impacts.find((item) => item.node.id === "workflow");
    expect(workflow?.direct).toBe(false);
    expect(workflow?.alternatives.length).toBeLessThanOrEqual(1);
    expect(workflow?.alternatives.length).toBe(1);
  });
  it("labels broad and inferred evidence and ignores missing or deleted nodes", () => {
    const data = graph();
    data.edges.push(edge("broad", apiNodeId("payments"), "unrelated", undefined, "INFERRED"), edge("missing", "a", "absent"));
    expect(analyzeImpact(data, comparison).find((item) => item.node.id === "unrelated")).toMatchObject({ precision: "BROAD", status: "INFERRED" });
    const removed = applyGraphCommand(data, { type: "removeNode", id: "a" });
    expect(removed.edges.some((item) => item.source === "a" || item.target === "a")).toBe(false);
    expect(analyzeImpact(removed, comparison).some((item) => item.node.id === "a")).toBe(false);
    expect(analyzeImpact(emptyGraph(), comparison)).toEqual([]);
  });
  it("validates drag and dialog connections and exact duplicates", () => {
    const data = graph();
    expect(() => validateEdge(data, edge("dup", endpoint, "a", location))).toThrow("already exists");
    expect(() => validateEdge(data, edge("invalid", "a", endpoint))).toThrow();
    expect(() => validateEdge(data, edge("bad-field", "a", "b", location))).toThrow();
    expect(validateEdge(data, edge("different", endpoint, "a", { ...location, pointer: pointer + "/id" }))).toBeTruthy();
  });
  it("rejects inconsistent field metadata and detects reordered duplicate locations", () => {
    const data = graph();
    for (const patch of [{ status: "404" }, { media: "text/plain" }, { direction: "request" as const }, { path: "/other" }]) {
      const invalid = { ...location, ...patch };
      expect(() => validateEdge(data, edge("invalid", endpointNodeId(invalid.apiId, invalid.method, invalid.path), "a", invalid))).toThrow();
    }
    const reordered: ContractLocation = { pointer: location.pointer, media: location.media, status: location.status,
      direction: location.direction, method: "GET", path: location.path, versionId: location.versionId, apiId: location.apiId };
    expect(() => validateEdge(data, edge("duplicate", endpoint, "a", reordered))).toThrow("already exists");
  });
  it("preserves pinned layout and leaves simulation inputs unchanged", () => {
    const data = graph(); data.positions.a = { x: 12, y: 34 };
    const before = JSON.stringify({ data, comparison });
    expect(layoutGraph(data).a).toEqual(data.positions.a);
    analyzeImpact(data, comparison);
    createImpactReport(data, comparison, true);
    expect(JSON.stringify({ data, comparison })).toBe(before);
  });
});
describe("report exports", () => {
  it("redacts database URLs, JWTs, key formats and credential assignments", () => {
    const jwt = ["eyJhbGciOiJIUzI1NiJ9", "eyJzdWIiOiJmaWN0aW9uIn0", "signature123456"].join(".");
    for (const value of [
      "postgresql://user:example@db.example.test/app",
      "sb_secret_" + "x".repeat(24), "sb_publishable_" + "x".repeat(24),
      jwt, "password=example-value", "-----BEGIN PRIVATE KEY-----",
    ]) expect(sanitizeLabel(value)).not.toContain(value);
    const data = graph();
    data.nodes[2].label = "token=example-value";
    const report = createImpactReport(data, { ...comparison, apiName: jwt });
    expect(JSON.stringify(report) + reportMarkdown(report)).not.toContain("example-value");
    expect(JSON.stringify(report) + reportMarkdown(report)).not.toContain(jwt);
  });
  it("excludes raw contracts and free-form evidence and sanitizes labels", () => {
    const data = graph(); data.edges[0].evidence = "private evidence"; data.nodes[2].owner = "private owner";
    const report = createImpactReport(data, { ...comparison, apiName: "contact@example.com" }, true);
    const serialized = JSON.stringify(report) + reportMarkdown(report);
    expect(serialized).not.toContain("private evidence");
    expect(serialized).not.toContain("private owner");
    expect(serialized).not.toContain("contact@example.com");
    expect(report.mode).toBe("simulated");
    expect(report.findings[0].remediation).toEqual(recommendations(change));
    expect(sanitizeLabel("Bearer abcdefghijklmnop")).toBe("[redacted]");
  });
});
