import type { Contract, Direction, Fact, FactKind, Json } from "./types";

type Obj = Record<string, unknown>;
export const object = (value: unknown): Obj => value !== null && typeof value === "object" && !Array.isArray(value) ? value as Obj : {};
export const escapePointer = (part: string) => part.replace(/~/g, "~0").replace(/\//g, "~1");
const sortedKeys = (value: Obj) => Object.keys(value).sort();

export function canonical(value: Json): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value !== null && typeof value === "object") {
    return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}
function json(value: unknown): Json {
  if (value === null || typeof value === "string" || typeof value === "boolean" || typeof value === "number") return value;
  if (Array.isArray(value)) return value.map(json);
  if (typeof value === "object") return Object.fromEntries(sortedKeys(object(value)).map((key) => [key, json(object(value)[key])]));
  return null;
}
export function resolvePointer(document: unknown, ref: string): unknown {
  if (ref === "#") return document;
  if (ref.startsWith("#") && !ref.startsWith("#/")) throw new Error("Local anchors are unsupported: " + ref);
  if (!ref.startsWith("#/")) throw new Error("External references are unsupported: " + ref);
  let parts: string[];
  try { parts = decodeURIComponent(ref.slice(2)).split("/").map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~")); }
  catch { throw new Error("Invalid reference: " + ref); }
  let current: unknown = document;
  for (const part of parts) {
    if (current === null || typeof current !== "object" || !Object.prototype.hasOwnProperty.call(current, part)) {
      throw new Error("Unresolved reference: " + ref);
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

export function normalizeContract(document: unknown, checkSchema?: (value: unknown, location: string) => void): Contract {
  const root = object(document);
  const isOpenApi31 = typeof root.openapi === "string" && root.openapi.startsWith("3.1.");
  const facts: Fact[] = [];
  const warnings = new Set<string>();
  if (root.webhooks) warnings.add("Webhooks are outside the current comparison scope.");
  let budget = 50_000;
  function dereference(value: unknown): Obj {
    let node = object(value);
    const seen = new Set<string>();
    while (typeof node.$ref === "string") {
      if (seen.has(node.$ref)) throw new Error("Circular reference outside a schema: " + node.$ref);
      seen.add(node.$ref);
      node = { ...object(resolvePointer(root, node.$ref)), ...Object.fromEntries(Object.entries(node).filter(([key]) => key !== "$ref")) };
    }
    return node;
  }
  function add(kind: FactKind, direction: Direction, path: string, method: string, location: string, value: Fact["value"], uncertain = false) {
    if (--budget < 0) throw new Error("Specification exceeds the comparison complexity limit.");
    facts.push({ kind, direction, path, method, location, value, ...(uncertain ? { uncertain } : {}) });
  }
  function schema(value: unknown, location: string, direction: Direction, path: string, method: string,
    stack: Set<string>, depth: number, required?: boolean, uncertain = false) {
    if (depth > 60) throw new Error("Schema nesting exceeds the supported depth.");
    if (depth === 0) checkSchema?.(value, location);
    if (typeof value === "boolean") { add(required === undefined ? "schema" : "property", direction, path, method, location, { allowed: value, ...(required === undefined ? {} : { required }) }, uncertain); return; }
    let node = object(value);
    if (typeof node.$ref === "string") {
      const ref = node.$ref;
      if (stack.has(ref)) {
        warnings.add("Recursive schema at " + location + " requires review when changed.");
        add(required === undefined ? "schema" : "property", direction, path, method, location, { recursive: true, ...(required === undefined ? {} : { required }) }, true);
        return;
      }
      const next = new Set(stack); next.add(ref);
      const target = resolvePointer(root, ref);
      checkSchema?.(target, ref);
      if (typeof target === "boolean") {
        schema(target, location, direction, path, method, next, depth + 1, required, uncertain);
        return;
      }
      if (!target || typeof target !== "object" || Array.isArray(target)) throw new Error("Reference does not point to a schema: " + ref);
      node = { ...object(target), ...Object.fromEntries(Object.entries(node).filter(([key]) => key !== "$ref")) };
      schema(node, location, direction, path, method, next, depth + 1, required, uncertain);
      return;
    }
    const shape: Fact["value"] = {};
    if (required !== undefined) shape.required = required;
    for (const key of ["type", "format", "nullable", "enum", "const", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf", "minLength", "maxLength", "pattern", "minItems", "maxItems", "uniqueItems", "minProperties", "maxProperties", "additionalProperties"]) {
      if (key === "nullable" && (isOpenApi31 || "type" in node || node.nullable === false)) continue;
      if (key === "type" && "type" in node) {
        const types = Array.isArray(node.type) ? [...node.type] : [node.type];
        if (!isOpenApi31 && node.nullable === true && !types.includes("null")) types.push("null");
        shape.type = types.map(json).sort((a, b) => canonical(a).localeCompare(canonical(b), "en"));
        continue;
      }
      if (key in node && (key !== "additionalProperties" || typeof node[key] === "boolean")) {
        const val = json(node[key]);
        shape[key] = (key === "enum" || key === "type") && Array.isArray(val) ? [...val].sort((a, b) => canonical(a).localeCompare(canonical(b), "en")) : val;
      }
    }
    const handled = new Set(["type", "format", "nullable", "enum", "const", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf", "minLength", "maxLength", "pattern", "minItems", "maxItems", "uniqueItems", "minProperties", "maxProperties", "additionalProperties", "properties", "required", "items", "allOf", "oneOf", "anyOf", "prefixItems", "not", "title", "description", "example", "examples", "default", "deprecated", "readOnly", "writeOnly", "$comment"]);
    const unsupported = sortedKeys(node).filter((key) =>
      ((!handled.has(key) || (isOpenApi31 && key === "nullable") || key === "default") && !key.startsWith("x-")));
    if (unsupported.length) {
      shape.unsupported = Object.fromEntries(unsupported.map((key) => [key, json(node[key])]));
      warnings.add("Unsupported schema keywords at " + location + ": " + unsupported.join(", ") + ".");
    }
    const composed = ["allOf", "oneOf", "anyOf", "not"].some((key) => key in node);
    const complex = uncertain || unsupported.length > 0 || composed;
    const properties = object(node.properties);
    const requiredNames = new Set(Array.isArray(node.required) ? node.required : []);
    const undeclared = [...requiredNames].filter((name) => typeof name === "string" && !(name in properties)).sort();
    if (undeclared.length) {
      shape.requiredWithoutProperty = undeclared.map(json);
      warnings.add("Required names without property definitions at " + location + " require review.");
    }
    add(required === undefined ? "schema" : "property", direction, path, method, location, shape, complex);
    for (const key of sortedKeys(properties)) {
      const property = dereferenceProperty(properties[key]);
      if ((direction === "request" && property.readOnly === true) || (direction === "response" && property.writeOnly === true)) continue;
      schema(properties[key], location + "/properties/" + escapePointer(key), direction, path, method, stack, depth + 1, requiredNames.has(key), complex);
    }
    if ("items" in node) schema(node.items, location + "/items", direction, path, method, stack, depth + 1, undefined, complex);
    if (node.additionalProperties && typeof node.additionalProperties === "object") schema(node.additionalProperties, location + "/additionalProperties", direction, path, method, stack, depth + 1, undefined, complex);
    for (const key of ["allOf", "oneOf", "anyOf", "prefixItems"]) {
      if (Array.isArray(node[key])) {
        warnings.add("Schema composition at " + location + "/" + key + " requires review when changed.");
        const members = [...node[key] as unknown[]];
        if (key !== "prefixItems") members.sort((a, b) => canonical(json(a)).localeCompare(canonical(json(b)), "en"));
        members.forEach((member, index) => schema(member, location + "/" + key + "/" + index, direction, path, method, stack, depth + 1, undefined, true));
      }
    }
    if ("not" in node) {
      warnings.add("Negated schema at " + location + " requires review when changed.");
      schema(node.not, location + "/not", direction, path, method, stack, depth + 1, undefined, true);
    }
  }
  function dereferenceProperty(value: unknown): Obj {
    const node = object(value);
    if (typeof node.$ref !== "string") return node;
    return { ...object(resolvePointer(root, node.$ref)), ...node };
  }
  const methods = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
  const paths = object(root.paths);
  for (const path of sortedKeys(paths)) {
    if (!path.startsWith("/")) continue;
    const item = dereference(paths[path]);
    const base = "/paths/" + escapePointer(path);
    add("endpoint", "neutral", path, "", base, {});
    for (const method of methods) {
      if (!item[method]) continue;
      const operation = dereference(item[method]);
      const op = base + "/" + method;
      if (operation.callbacks) warnings.add("Callbacks at " + op + " are outside the current comparison scope.");
      add("operation", "neutral", path, method, op, {});
      const params = new Map<string, Obj>();
      for (const raw of [...(Array.isArray(item.parameters) ? item.parameters : []), ...(Array.isArray(operation.parameters) ? operation.parameters : [])]) {
        const param = dereference(raw);
        params.set(String(param.in) + ":" + String(param.name), param);
      }
      for (const key of [...params.keys()].sort()) {
        const param = params.get(key)!;
        const loc = op + "/parameters/" + escapePointer(key);
        const style = typeof param.style === "string" ? param.style : param.in === "query" || param.in === "cookie" ? "form" : "simple";
        add("parameter", "request", path, method, loc, {
          required: Boolean(param.required), style,
          explode: typeof param.explode === "boolean" ? param.explode : style === "form",
          allowReserved: Boolean(param.allowReserved), allowEmptyValue: Boolean(param.allowEmptyValue),
        });
        if ("schema" in param) schema(param.schema, loc + "/schema", "request", path, method, new Set(), 0);
        const content = object(param.content);
        for (const media of sortedKeys(content)) {
          add("media", "request", path, method, loc + "/content/" + escapePointer(media), {});
          if ("schema" in object(content[media])) schema(object(content[media]).schema, loc + "/content/" + escapePointer(media) + "/schema", "request", path, method, new Set(), 0);
        }
      }
      if (operation.requestBody) {
        const body = dereference(operation.requestBody);
        const loc = op + "/requestBody";
        add("body", "request", path, method, loc, { required: Boolean(body.required) });
        const content = object(body.content);
        for (const media of sortedKeys(content)) {
          add("media", "request", path, method, loc + "/content/" + escapePointer(media), {});
          if ("schema" in object(content[media])) schema(object(content[media]).schema, loc + "/content/" + escapePointer(media) + "/schema", "request", path, method, new Set(), 0);
        }
      }
      const responses = object(operation.responses);
      for (const code of sortedKeys(responses)) {
        if (code.startsWith("x-")) continue;
        const response = dereference(responses[code]);
        const loc = op + "/responses/" + escapePointer(code);
        if (response.headers) warnings.add("Response headers at " + loc + " are outside the current comparison scope.");
        if (response.links) warnings.add("Response links at " + loc + " are outside the current comparison scope.");
        add("response", "response", path, method, loc, {});
        const content = object(response.content);
        for (const media of sortedKeys(content)) {
          add("media", "response", path, method, loc + "/content/" + escapePointer(media), {});
          if ("schema" in object(content[media])) schema(object(content[media]).schema, loc + "/content/" + escapePointer(media) + "/schema", "response", path, method, new Set(), 0);
        }
      }
    }
  }
  return { facts: facts.sort((a, b) => a.location < b.location ? -1 : a.location > b.location ? 1 : 0), warnings: [...warnings].sort() };
}
