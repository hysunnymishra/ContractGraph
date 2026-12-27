import { canonical } from "./normalize";
import type { Change, Compatibility, Contract, Fact, Json } from "./types";

type Rule = { compatibility: Compatibility; ruleId: string; explanation: string };
const breaking = (ruleId: string, explanation: string): Rule => ({ compatibility: "BREAKING", ruleId, explanation });
const safe = (ruleId: string, explanation: string): Rule => ({ compatibility: "NON_BREAKING", ruleId, explanation });
const review = (ruleId: string, explanation: string): Rule => ({ compatibility: "REVIEW_REQUIRED", ruleId, explanation });

function presence(fact: Fact, added: boolean): Rule {
  const { kind, direction, value } = fact;
  if (kind === "endpoint" || kind === "operation") return added
    ? safe("surface.add", "A new API surface is available.")
    : breaking("surface.remove", "An existing API surface was removed.");
  if (kind === "parameter") return added
    ? value.required ? breaking("parameter.required.add", "A new request parameter is required.") : safe("parameter.optional.add", "An optional request parameter was added.")
    : breaking("parameter.remove", "An existing request parameter was removed.");
  if (kind === "body") return added
    ? value.required ? breaking("body.required.add", "A request body is now required.") : safe("body.optional.add", "An optional request body was added.")
    : review("body.remove", "The request body was removed. Check client usage.");
  if (kind === "response") return added ? review("response.add", "A new response status may require client handling.")
    : breaking("response.remove", "A previously supported response status was removed.");
  if (kind === "media") return direction === "request"
    ? added ? safe("request.media.add", "An additional request media type is accepted.") : breaking("request.media.remove", "A request media type is no longer accepted.")
    : added ? review("response.media.add", "An additional response media type may affect consumers.") : breaking("response.media.remove", "A response media type was removed.");
  if (kind === "property") {
    if (direction === "request") return added
      ? value.required ? breaking("request.property.required.add", "A new request property is required.") : safe("request.property.optional.add", "An optional request property was added.")
      : review("request.property.remove", "A request property was removed. Check how clients use it.");
    return added
      ? value.required ? review("response.property.required.add", "A required response property was added. Check strict consumers.") : safe("response.property.optional.add", "An optional response property was added.")
      : breaking("response.property.remove", "An existing response property was removed.");
  }
  return review("schema.structure", "A schema structure was added or removed. Review its effect on clients.");
}

function subset(a: Json[], b: Json[], types = false) {
  const set = new Set(b.map(canonical));
  return a.every((value) => set.has(canonical(value)) || (types && value === "integer" && set.has(canonical("number"))));
}
function classifyField(fact: Fact, field: string, before: Json, after: Json): Rule {
  const direction = fact.direction;
  if (field === "required") {
    if (direction === "request") return after === true
      ? breaking("request.required", "A request value is now required.")
      : safe("request.optional", "A request value is now optional.");
    return after === true ? safe("response.required", "The response guarantees this property.")
      : breaking("response.optional", "The response no longer guarantees this property.");
  }
  if (field === "enum" || field === "type") {
    const oldSet = Array.isArray(before) ? before : before === null ? [] : [before];
    const newSet = Array.isArray(after) ? after : after === null ? [] : [after];
    if (!oldSet.length || !newSet.length) return review("schema." + field + ".unspecified", "The schema constraint was introduced or removed. Review the contract.");
    const narrowed = subset(newSet, oldSet, field === "type");
    const widened = subset(oldSet, newSet, field === "type");
    if (narrowed && widened) return safe("schema.equivalent", "The allowed values are equivalent.");
    if (direction === "request") return narrowed
      ? breaking("request." + field + ".narrow", "The request accepts fewer values.")
      : widened ? safe("request." + field + ".widen", "The request accepts additional values.")
      : breaking("request." + field + ".replace", "Some previously accepted request values are no longer supported.");
    if (field === "enum" && narrowed) return review("response.enum.narrow", "The response enum narrowed. Check whether consumers rely on the removed values.");
    if (widened) return breaking("response." + field + ".widen", "The response may contain values outside the previous contract.");
    if (field === "type" && narrowed) return safe("response.type.narrow", "The response type became more specific.");
    return breaking("response." + field + ".replace", "The response allows incompatible values.");
  }
  if (field === "nullable") {
    const nowNullable = after === true;
    return direction === "request"
      ? nowNullable ? safe("request.null.allow", "Requests now accept null.") : breaking("request.null.remove", "Requests no longer accept null.")
      : nowNullable ? breaking("response.null.allow", "Responses may now contain null.") : safe("response.null.remove", "Responses no longer contain null.");
  }
  return review("schema.constraint", "The schema constraint changed. Review its effect on existing clients.");
}

export function compareContracts(original: Contract, updated: Contract): Change[] {
  const oldFacts = new Map(original.facts.map((fact) => [fact.location, fact]));
  const newFacts = new Map(updated.facts.map((fact) => [fact.location, fact]));
  const locations = [...new Set([...oldFacts.keys(), ...newFacts.keys()])].sort();
  const changes: Change[] = [];
  const covered = new Set<string>();
  const complexRule = review("schema.complex", "A composed or unsupported schema changed. Review its combined constraints.");
  const legacy = !original.warnings || !updated.warnings;
  function isCovered(location: string) {
    let parent = location.lastIndexOf("/");
    while (parent > 0) {
      if (covered.has(location.slice(0, parent))) return true;
      parent = location.lastIndexOf("/", parent - 1);
    }
    return false;
  }
  function emit(fact: Fact, location: string, field: string, oldValue: Json, newValue: Json, rule: Rule) {
    changes.push({
      id: rule.ruleId + ":" + location, category: fact.kind, severity: rule.compatibility === "BREAKING" ? "High" : rule.compatibility === "REVIEW_REQUIRED" ? "Medium" : "Low",
      compatibility: rule.compatibility, location, oldValue, newValue, explanation: rule.explanation,
      ruleId: rule.ruleId, path: fact.path, method: fact.method,
    });
    void field;
  }
  for (const location of locations) {
    if (isCovered(location)) continue;
    const before = oldFacts.get(location);
    const after = newFacts.get(location);
    if (!before || !after) {
      const fact = (after || before)!;
      emit(fact, location, "presence", before?.value ?? null, after?.value ?? null, legacy || fact.uncertain ? complexRule : presence(fact, Boolean(after)));
      covered.add(location);
      continue;
    }
    const fields = [...new Set([...Object.keys(before.value), ...Object.keys(after.value)])].sort();
    for (const field of fields) {
      const oldValue = before.value[field] ?? null;
      const newValue = after.value[field] ?? null;
      if (canonical(oldValue) === canonical(newValue)) continue;
      emit(after, location + "/" + field, field, oldValue, newValue,
        legacy || before.uncertain || after.uncertain ? complexRule : classifyField(after, field, oldValue, newValue));
    }
  }
  return changes;
}
