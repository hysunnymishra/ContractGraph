import { z } from "zod";

export const environments = ["Production", "Staging", "Development"] as const;
export const apiSchema = z.object({
  name: z.string().trim().min(1, "Enter an API name").max(80),
  provider: z.string().trim().min(1, "Enter a provider").max(80),
  baseUrl: z.string().trim().url("Enter a valid URL").refine(
    (value) => /^https?:\/\//i.test(value), "Use an HTTP or HTTPS URL"
  ),
  environment: z.enum(environments),
  specUrl: z.string().trim().refine((value) => !value || /^https?:\/\/[^\s]+$/i.test(value), "Enter a valid specification URL").optional(),
});

export type ApiInput = z.infer<typeof apiSchema>;
export type ApiStatus = "Healthy" | "Warning" | "Breaking" | "Unassessed";
export type ApiRecord = ApiInput & {
  id: string;
  version: string;
  updatedAt: string;
  status: ApiStatus;
  monitored?: boolean;
  specFileName?: string;
  demonstration?: boolean;
};
export type Activity = {
  id: string;
  apiId: string;
  apiName: string;
  kind: "Breaking change" | "Schema updated" | "API added";
  detail: string;
  createdAt: string;
};
export type CatalogState = { apis: ApiRecord[]; activity: Activity[]; demonstration: boolean };

export function summarizeCatalog(state: CatalogState) {
  const changed = new Set(state.activity.filter((item) => item.kind !== "API added").map((item) => item.apiId));
  const breaking = state.activity.filter((item) => item.kind === "Breaking change").length;
  return {
    total: state.apis.length,
    changed: state.apis.filter((api) => changed.has(api.id)).length,
    breaking,
    monitored: state.apis.filter((api) => api.monitored).length,
    healthy: state.apis.filter((api) => api.status === "Healthy").length,
    warning: state.apis.filter((api) => api.status === "Warning").length,
    attention: state.apis.filter((api) => api.status === "Breaking").length,
    unassessed: state.apis.filter((api) => api.status === "Unassessed").length,
  };
}

export function selectApis(apis: ApiRecord[], query: string, environment: string, sort: string) {
  const term = query.trim().toLowerCase();
  return apis.filter((api) =>
    (!term || (api.name + " " + api.provider).toLowerCase().includes(term)) &&
    (environment === "All environments" || api.environment === environment)
  ).sort((a, b) => sort === "Name A–Z" ? a.name.localeCompare(b.name) : b.updatedAt.localeCompare(a.updatedAt));
}

export function readOpenApiJson(text: string): string {
  const document: unknown = JSON.parse(text);
  if (!document || typeof document !== "object" || !("openapi" in document || "swagger" in document)) {
    throw new Error("Choose an OpenAPI or Swagger JSON document.");
  }
  if ("info" in document && document.info && typeof document.info === "object" &&
    "version" in document.info && typeof document.info.version === "string") return document.info.version;
  return "Unversioned";
}
