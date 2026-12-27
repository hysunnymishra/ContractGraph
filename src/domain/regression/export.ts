import { strToU8, zipSync } from "fflate";
import type { RegressionTestPlan, TestExport } from "./model";

// Fixed source templates never contain imported strings. All variable data lives in JSON.
const testSource = `import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Schema = Record<string, unknown>;
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function matches(value: unknown, schema: Schema): boolean {
  const types = Array.isArray(schema.type) ? schema.type : typeof schema.type === "string" ? [schema.type] : [];
  const isType = (t: unknown) => t === "null" ? value === null :
    t === "integer" ? typeof value === "number" && Number.isInteger(value) :
    t === "array" ? Array.isArray(value) : t === "object" ? record(value) : typeof value === t;
  if (schema.allowed === false || types.length && !types.some(isType)) return false;
  if (Array.isArray(schema.enum) && !schema.enum.some((item) => JSON.stringify(item) === JSON.stringify(value))) return false;
  if ("const" in schema && JSON.stringify(schema.const) !== JSON.stringify(value)) return false;
  if (typeof value === "number") {
    if (typeof schema.minimum === "number" && value < schema.minimum || typeof schema.maximum === "number" && value > schema.maximum) return false;
    if (typeof schema.exclusiveMinimum === "number" && value <= schema.exclusiveMinimum || typeof schema.exclusiveMaximum === "number" && value >= schema.exclusiveMaximum) return false;
    if (typeof schema.multipleOf === "number" && (schema.multipleOf <= 0 || Math.abs(value / schema.multipleOf - Math.round(value / schema.multipleOf)) > 1e-8)) return false;
  }
  if (typeof value === "string" && (typeof schema.minLength === "number" && [...value].length < schema.minLength ||
    typeof schema.maxLength === "number" && [...value].length > schema.maxLength)) return false;
  if (Array.isArray(value)) {
    if (typeof schema.minItems === "number" && value.length < schema.minItems || typeof schema.maxItems === "number" && value.length > schema.maxItems) return false;
    if (schema.uniqueItems === true && new Set(value.map((item) => JSON.stringify(item))).size !== value.length) return false;
    if (record(schema.items) && !value.every((item) => matches(item, schema.items as Schema))) return false;
  }
  if (record(value)) {
    const properties = record(schema.properties) ? schema.properties : {};
    if (Array.isArray(schema.required) && schema.required.some((key) => typeof key === "string" && !(key in value))) return false;
    if (typeof schema.minProperties === "number" && Object.keys(value).length < schema.minProperties ||
      typeof schema.maxProperties === "number" && Object.keys(value).length > schema.maxProperties) return false;
    for (const [key, child] of Object.entries(value)) {
      const sub = properties[key];
      if (!sub && schema.additionalProperties === false) return false;
      if (record(sub) && !matches(child, sub)) return false;
    }
  }
  return true;
}
`;
// Opaque references permit local correlation without exporting workspace identifiers.
function reference(value: string): string {
  let hash = 2166136261;
  for (const char of value) { hash ^= char.charCodeAt(0); hash = Math.imul(hash, 16777619); }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
const safeRule = (s: string) => /^[a-z][a-z.]{0,70}$/.test(s) ? s : "unknown";
export function exportPlan(plan: RegressionTestPlan): TestExport {
  const files: TestExport["files"] = [];
  const add = (path: string, content: string) => { files.push({ path, content }); };
  const generated = plan.cases.filter((c) => c.generationStatus === "GENERATED" && c.assertion && c.fixture);
  add("README.md", "# ContractGraph regression checks\n\nThese are synthetic offline checks. They do not execute a provider or prove integration correctness.\n\nInstall with `npm install`, then run `npm run typecheck` and `npm test`. Tests use the compatible baseline by default. Set `CG_FIXTURE=candidate` to check the proposed synthetic fixture. A failure indicates a mismatch with the baseline response or proposed request constraints.\n\nReplace fixture values with sanitized data as needed. Review the manifest and manual checklist before sharing.\n");
  add("package.json", JSON.stringify({ name: "contractgraph-regression", private: true, type: "module", scripts: { typecheck: "tsc --noEmit", test: "vitest run" }, devDependencies: { "@types/node": "^24.0.0", typescript: "^5.9.3", vitest: "^5.1.2" } }, null, 2) + "\n");
  add("tsconfig.json", JSON.stringify({ compilerOptions: { target: "ES2022", module: "NodeNext", moduleResolution: "NodeNext", strict: true, skipLibCheck: true, types: ["node"] }, include: ["*.ts"] }, null, 2) + "\n");
  generated.forEach((c, i) => {
    const n = String(i + 1).padStart(3, "0");
    const data = { synthetic: true, baseline: c.fixture!.baseline, candidate: c.fixture!.candidate,
      schema: c.assertion!.schema, candidateSchema: c.assertion!.candidateSchema,
      candidatePresent: !c.assertion!.requiresPresence };
    add("fixture-" + n + ".json", JSON.stringify(data, null, 2) + "\n");
    add("scenario-" + n + ".test.ts", "// Source finding reference " + reference(c.findingId) + "\n" + testSource + `
const fixture: unknown = JSON.parse(readFileSync(new URL("./fixture-${n}.json", import.meta.url), "utf8"));
if (!record(fixture) || !record(fixture.schema) || !record(fixture.candidateSchema)) throw new Error("Invalid fixture");
const baselineSchema = fixture.schema;
const candidateSchema = fixture.candidateSchema;
const candidate = process.env.CG_FIXTURE === "candidate";
describe("Scenario ${n} · ${safeRule(c.ruleId)}", () => {
  it("preserves the expected contract behavior", () => {
    expect(candidate ? fixture.candidatePresent !== false : true, "Required value must be present").toBe(true);
    const schema = candidate ? candidateSchema : baselineSchema;
    expect(matches(candidate ? fixture.candidate : fixture.baseline, schema), "Fixture must satisfy contract constraints").toBe(true);
  });
});
`);
  });
  add("findings.json", JSON.stringify(plan.cases.map((c, i) => ({ scenario: i + 1, rule: safeRule(c.ruleId), severity: c.severity,
    findingRef: reference(c.findingId), direction: c.direction, status: c.generationStatus, kind: c.kind })), null, 2) + "\n");
  add("manual-review.md", "# Manual review\n\n" + plan.cases.filter((c) => c.generationStatus === "MANUAL_REVIEW_REQUIRED")
    .map((c) => "- " + safeRule(c.ruleId) + " · Review this finding with the contract owner.").join("\n") + "\n");
  return { files };
}
export function safeArchive(files: TestExport["files"]): Uint8Array {
  const entries: Record<string, Uint8Array> = Object.create(null) as Record<string, Uint8Array>;
  const names = new Set<string>();
  for (const file of files) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(file.path) || file.path.includes("..") ||
      names.has(file.path.toLowerCase())) throw new Error("Unsafe or duplicate export filename.");
    names.add(file.path.toLowerCase());
    entries[file.path] = strToU8(file.content);
  }
  return zipSync(entries, { level: 6 });
}
