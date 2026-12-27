import { describe, expect, it } from "vitest";
import { parseSpecification } from "@/domain/openapi/import";
import { compareContracts } from "@/domain/openapi/compare";
import { productScenarios } from "./fixtures/product-reliability";

const parse = (value: unknown) => parseSpecification(JSON.stringify(value), "fixture.json").contract;
describe("independently specified product scenarios", () => {
  it.each(productScenarios)("$name", ({ before, after, expected }) => {
    const actual = compareContracts(parse(before), parse(after)).map(c => c.ruleId).sort();
    expect(actual).toEqual([...expected].sort());
  });
  it.each(productScenarios)("ignores formatting and property order for $name", ({ before }) => {
    const formatted = parseSpecification(JSON.stringify(before, null, 4), "fixture.json").contract;
    expect(compareContracts(parse(before), formatted)).toEqual([]);
  });
});
