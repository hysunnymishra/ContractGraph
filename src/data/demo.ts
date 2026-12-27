import type { CatalogState } from "@/domain/catalog";

export const emptyCatalog: CatalogState = { apis: [], activity: [], demonstration: false };

export const demoCatalog: CatalogState = {
  demonstration: true,
  apis: [
    { id: "stripe", name: "Payments API", provider: "Stripe", baseUrl: "https://api.stripe.com", environment: "Production", specUrl: "https://example.com/payments.json", version: "2025.03", status: "Breaking", monitored: true, updatedAt: "2025-03-18T10:42:00Z" },
    { id: "github", name: "GitHub REST API", provider: "GitHub", baseUrl: "https://api.github.com", environment: "Production", specUrl: "https://example.com/github.json", version: "2025.02", status: "Warning", monitored: true, updatedAt: "2025-03-17T15:20:00Z" },
    { id: "slack", name: "Slack Web API", provider: "Slack", baseUrl: "https://slack.com/api", environment: "Staging", specUrl: "https://example.com/slack.json", version: "2025.01", status: "Healthy", monitored: true, updatedAt: "2025-03-16T09:10:00Z" },
    { id: "billing", name: "Billing API", provider: "Chargebee", baseUrl: "https://example.com/billing", environment: "Production", specUrl: "https://example.com/billing.json", version: "1.4", status: "Healthy", monitored: true, updatedAt: "2025-03-14T12:00:00Z" },
  ],
  activity: [
    { id: "a1", apiId: "stripe", apiName: "Payments API", kind: "Breaking change", detail: "Response field removed from payment intent", createdAt: "2025-03-18T10:42:00Z" },
    { id: "a2", apiId: "github", apiName: "GitHub REST API", kind: "Schema updated", detail: "New optional fields in repository response", createdAt: "2025-03-17T15:20:00Z" },
    { id: "a3", apiId: "slack", apiName: "Slack Web API", kind: "Schema updated", detail: "Channel history schema updated", createdAt: "2025-03-16T09:10:00Z" },
    { id: "a4", apiId: "billing", apiName: "Billing API", kind: "API added", detail: "API registered in workspace", createdAt: "2025-03-14T12:00:00Z" },
  ],
};
