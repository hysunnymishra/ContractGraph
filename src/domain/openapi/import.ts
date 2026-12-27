import AjvDraft4 from "ajv-draft-04";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { openapiV3, openapiV31 } from "@apidevtools/openapi-schemas";
import { parseDocument } from "yaml";
import { normalizeContract, object, resolvePointer } from "./normalize";
import type { SpecVersion } from "./types";

const ajv30 = new AjvDraft4({ strict: false, allErrors: false, validateFormats: false });
const ajv31 = new Ajv2020({ strict: false, allErrors: false, validateFormats: false });
addFormats(ajv30);
addFormats(ajv31);
const validate30 = ajv30.compile(openapiV3);
// AJV resolves the OpenAPI schema's dynamic meta anchor incorrectly in this
// context. The base OpenAPI schema permits object and boolean Schema Objects.
const documentSchema31 = structuredClone(openapiV31);
function replaceDynamicSchemaReferences(value: unknown) {
  if (!value || typeof value !== "object") return;
  const node = value as Record<string, unknown>;
  if (node.$dynamicRef === "#meta") {
    delete node.$dynamicRef;
    node.$ref = "#/$defs/schema";
  }
  Object.values(node).forEach(replaceDynamicSchemaReferences);
}
replaceDynamicSchemaReferences(documentSchema31);
const validate31 = ajv31.compile(documentSchema31);
const validateSchema31 = ajv31.getSchema("https://json-schema.org/draft/2020-12/schema")!;
export const MAX_SPEC_BYTES = 5_000_000;

export function parseSpecification(text: string, filename: string) {
  if (new TextEncoder().encode(text).byteLength > MAX_SPEC_BYTES) throw new Error("Specification exceeds the 5 MB limit.");
  const extension = filename.toLowerCase().split(".").pop();
  let document: unknown;
  try {
    if (extension === "json") document = JSON.parse(text) as unknown;
    else if (extension === "yaml" || extension === "yml") {
      const parsed = parseDocument(text, { uniqueKeys: true });
      if (parsed.errors.length) throw new Error("Invalid YAML");
      document = parsed.toJS({ maxAliasCount: 50 }) as unknown;
    } else throw new Error("Unsupported file");
  } catch {
    throw new Error("Choose a valid JSON or YAML specification file.");
  }
  const root = object(document);
  const version = root.openapi;
  if (typeof version !== "string" || !/^3\.(0|1)\.\d+$/.test(version)) {
    throw new Error("Only OpenAPI 3.0.x and 3.1.x are supported.");
  }
  const isOpenApi31 = version.startsWith("3.1.");
  // YAML aliases can create cycles in the parsed document itself.
  const active = new Set<object>();
  let count = 0;
  function inspect(value: unknown, depth: number) {
    if (depth > 100 || ++count > 150_000) throw new Error("Specification exceeds the supported complexity limit.");
    if (!value || typeof value !== "object") return;
    if (active.has(value)) throw new Error("Circular YAML aliases are unsupported.");
    active.add(value);
    const node = object(value);
    if (typeof node.$ref === "string") resolvePointer(document, node.$ref);
    for (const child of Object.values(value)) inspect(child, depth + 1);
    active.delete(value);
  }
  inspect(document, 0);
  const validator = version.startsWith("3.0.") ? validate30 : validate31;
  if (!validator(document)) {
    const error = validator.errors?.[0];
    throw new Error("Invalid OpenAPI document at " + (error?.instancePath || "/") + ": " + (error?.message || "invalid structure"));
  }
  const info = object(root.info);
  if (typeof info.title !== "string" || typeof info.version !== "string") throw new Error("API title and version are required.");
  const checked = new WeakSet<object>();
  function checkSchema(value: unknown, location: string) {
    if (!isOpenApi31) return;
    if (value && typeof value === "object") {
      if (checked.has(value)) return;
      checked.add(value);
    }
    if (!validateSchema31(value)) {
      const error = validateSchema31.errors?.[0];
      throw new Error("Invalid JSON Schema at " + location + (error?.instancePath || "") + ": " + (error?.message || "invalid schema"));
    }
  }
  for (const [name, schema] of Object.entries(object(object(root.components).schemas))) {
    checkSchema(schema, "/components/schemas/" + name);
  }
  return { title: info.title, version: info.version, openapi: version, contract: normalizeContract(document, checkSchema) };
}

export async function createSpecVersion(text: string, filename: string, apiId: string, demonstration = false): Promise<SpecVersion> {
  const parsed = parseSpecification(text, filename);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return {
    id: crypto.randomUUID(), apiId, version: parsed.version, title: parsed.title, openapi: parsed.openapi,
    importedAt: new Date().toISOString(), filename, hash, validation: "Valid", contract: parsed.contract, demonstration,
  };
}
