// Expected rules are specified independently of the comparison implementation.
const object = (properties: object, required: string[] = []) => ({ type: "object", properties, ...(required.length ? { required } : {}) });
const string = { type: "string" };
function document(title: string, path: string, response: object, request?: object, version = "3.1.0") {
  return { openapi: version, info: { title, version: "1" }, paths: { [path]: { post: {
    ...(request ? { requestBody: { content: { "application/json": { schema: request } } } } : {}),
    responses: { "200": { description: "Success", content: { "application/json": { schema: response } } } },
  } } } };
}
export const productScenarios = [
  { name: "Payment processing", before: document("Payments", "/payments", object({ id: string, receipt: string }, ["id", "receipt"])),
    after: document("Payments", "/payments", object({ id: string }, ["id"])), expected: ["response.property.remove"] },
  { name: "E-commerce orders", before: document("Orders", "/orders", object({ id: string }), object({ sku: string }, ["sku"]), "3.0.3"),
    after: document("Orders", "/orders", object({ id: string }), object({ sku: string, region: string }, ["sku", "region"]), "3.0.3"), expected: ["request.property.required.add"] },
  { name: "Customer management", before: document("Customers", "/customers", object({ id: string })),
    after: document("Customers", "/customers", object({ id: { type: "integer" } })), expected: ["response.type.replace"] },
  { name: "Subscription billing", before: document("Subscriptions", "/subscriptions", object({ state: { type: "string", enum: ["active"] } })),
    after: document("Subscriptions", "/subscriptions", object({ state: { type: "string", enum: ["active", "paused"] } })), expected: ["response.enum.widen"] },
  { name: "Inventory management", before: document("Inventory", "/inventory", object({ items: { type: "array", items: object({ sku: string, bin: string }, ["sku", "bin"]) } })),
    after: document("Inventory", "/inventory", object({ items: { type: "array", items: object({ sku: string }, ["sku"]) } })), expected: ["response.property.remove"] },
].map(scenario => ({ ...scenario, after: { ...scenario.after, info: { ...scenario.after.info, version: "2" } } }));
