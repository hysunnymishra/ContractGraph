import { describe, expect, it } from "vitest";
import { apiSchema, readOpenApiJson, selectApis, summarizeCatalog } from "@/domain/catalog";
import { demoCatalog, emptyCatalog } from "@/data/demo";

const valid = { name: " Orders API ", provider: "Acme", baseUrl: "https://example.com", environment: "Production", specUrl: "" };

describe("API validation", () => {
  it("trims valid input", () => {
    expect(apiSchema.parse(valid).name).toBe("Orders API");
  });
  it("rejects missing names and invalid URLs", () => {
    expect(apiSchema.safeParse({ ...valid, name: "", baseUrl: "not a URL" }).success).toBe(false);
    expect(apiSchema.safeParse({ ...valid, specUrl: "ftp://example.com" }).success).toBe(false);
  });
  it("reads a version from an OpenAPI document", () => {
    expect(readOpenApiJson('{"openapi":"3.1.0","info":{"version":"1.2"}}')).toBe("1.2");
    expect(() => readOpenApiJson('{"hello":"world"}')).toThrow();
  });
});

describe("catalog queries", () => {
  it("summarizes demonstration and empty workspaces", () => {
    expect(summarizeCatalog(demoCatalog)).toMatchObject({ total: 4, changed: 3, breaking: 1, monitored: 4, healthy: 2 });
    expect(summarizeCatalog(emptyCatalog)).toMatchObject({ total: 0, changed: 0, breaking: 0, monitored: 0 });
  });
  it("filters and sorts without changing the source", () => {
    const result = selectApis(demoCatalog.apis, "github", "Production", "Name A–Z");
    expect(result.map((api) => api.id)).toEqual(["github"]);
    expect(selectApis(demoCatalog.apis, "", "Staging", "Recently updated").map((api) => api.id)).toEqual(["slack"]);
    expect(demoCatalog.apis[0].id).toBe("stripe");
  });
});
