const customerPath = "/customers/{id}";
const base = {
  openapi: "3.0.3",
  info: { title: "Example Customer API", version: "1.0.0" },
  paths: {
    [customerPath]: {
      get: {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Customer", content: { "application/json": { schema: { $ref: "#/components/schemas/Customer" } } } },
        },
      },
    },
  },
  components: {
    schemas: {
      Customer: {
        type: "object", required: ["id", "name"],
        properties: {
          id: { type: "string" }, name: { type: "string" },
          tier: { type: "string", minLength: 2 },
        },
      },
    },
  },
};
const updated = {
  ...base,
  info: { title: "Example Customer API", version: "2.0.0" },
  components: {
    schemas: {
      Customer: {
        type: "object", required: ["id"],
        properties: {
          id: { type: "string" }, tier: { type: "string", minLength: 3 },
          region: { type: "string" },
        },
      },
    },
  },
};
export const customerSamples = [
  { filename: "customers-v1.json", text: JSON.stringify(base, null, 2) },
  { filename: "customers-v2.json", text: JSON.stringify(updated, null, 2) },
];
