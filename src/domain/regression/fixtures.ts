import type { Json } from "../openapi/types";

export type Shape = Record<string, Json>;
const allowed = new Set(["type", "enum", "const", "nullable", "required", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf", "minLength", "maxLength", "minItems", "maxItems", "uniqueItems", "minProperties", "maxProperties", "additionalProperties"]);
const primitive = (v: Json, type: string) => type === "null" ? v === null : type === "integer" ? typeof v === "number" && Number.isInteger(v) :
  type === "number" ? typeof v === "number" : type === "array" ? Array.isArray(v) : type === "object" ? v !== null && typeof v === "object" && !Array.isArray(v) : typeof v === type;

export function accepts(value: Json, shape: Shape): boolean {
  if (shape.allowed === false || shape.recursive || shape.unsupported) return false;
  const types = Array.isArray(shape.type) ? shape.type : typeof shape.type === "string" ? [shape.type] : [];
  if (types.length && !types.some((t) => typeof t === "string" && primitive(value, t))) return false;
  if (Array.isArray(shape.enum) && !shape.enum.some((v) => JSON.stringify(v) === JSON.stringify(value))) return false;
  if ("const" in shape && JSON.stringify(shape.const) !== JSON.stringify(value)) return false;
  if (typeof value === "number") {
    if (typeof shape.minimum === "number" && value < shape.minimum || typeof shape.maximum === "number" && value > shape.maximum) return false;
    if (typeof shape.exclusiveMinimum === "number" && value <= shape.exclusiveMinimum || typeof shape.exclusiveMaximum === "number" && value >= shape.exclusiveMaximum) return false;
    if (typeof shape.multipleOf === "number" && (shape.multipleOf <= 0 || Math.abs(value / shape.multipleOf - Math.round(value / shape.multipleOf)) > 1e-8)) return false;
  }
  if (typeof value === "string" && (typeof shape.minLength === "number" && [...value].length < shape.minLength ||
    typeof shape.maxLength === "number" && [...value].length > shape.maxLength)) return false;
  if (Array.isArray(value) && (typeof shape.minItems === "number" && value.length < shape.minItems ||
    typeof shape.maxItems === "number" && value.length > shape.maxItems || shape.uniqueItems === true && new Set(value.map((v) => JSON.stringify(v))).size !== value.length)) return false;
  if (Array.isArray(value) && shape.items && typeof shape.items === "object" && !Array.isArray(shape.items) &&
    !value.every((v) => accepts(v, shape.items as Shape))) return false;
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    const props = shape.properties;
    const properties = props && typeof props === "object" && !Array.isArray(props) ? props : {};
    if (Array.isArray(shape.required) && shape.required.some((k) => typeof k === "string" && !(k in value))) return false;
    if (typeof shape.minProperties === "number" && Object.keys(value).length < shape.minProperties ||
      typeof shape.maxProperties === "number" && Object.keys(value).length > shape.maxProperties) return false;
    for (const [key, child] of Object.entries(value)) {
      const sub = properties[key];
      if (!sub && shape.additionalProperties === false) return false;
      if (sub && typeof sub === "object" && !Array.isArray(sub) && !accepts(child, sub)) return false;
    }
  }
  return true;
}

// Generate only bounded primitive values. Composite schemas are assembled from normalized facts.
export function syntheticValue(shape: Shape, depth = 0): Json | undefined {
  if (depth > 12 || Object.keys(shape).some((key) => !allowed.has(key))) return undefined;
  if ("const" in shape) return accepts(shape.const, shape) ? shape.const : undefined;
  if (Array.isArray(shape.enum)) return shape.enum.find((v) => accepts(v, shape));
  const types = Array.isArray(shape.type) ? shape.type : typeof shape.type === "string" ? [shape.type] : [];
  const type = types.find((t) => t !== "null") || types[0];
  let value: Json;
  if (type === "string") {
    const length = typeof shape.minLength === "number" ? Math.max(1, Math.ceil(shape.minLength)) : 1;
    if (length > 256) return undefined;
    value = "x".repeat(length);
  } else if (type === "integer" || type === "number") {
    const min = typeof shape.minimum === "number" ? shape.minimum : 0;
    const exclusive = typeof shape.exclusiveMinimum === "number" ? shape.exclusiveMinimum : undefined;
    const step = typeof shape.multipleOf === "number" && shape.multipleOf > 0 ? shape.multipleOf : 1;
    let n = Math.ceil(Math.max(min, exclusive === undefined ? min : exclusive + step) / step) * step;
    if (type === "integer") n = Math.ceil(n);
    value = n;
  } else if (type === "boolean") value = false;
  else if (type === "null") value = null;
  else if (type === "array") value = [];
  else if (type === "object") value = {};
  else return undefined;
  return accepts(value, shape) ? value : undefined;
}
