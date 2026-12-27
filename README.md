# ContractGraph

ContractGraph is a local workspace for understanding how API contract changes may affect the services and workflows that consume them. It compares OpenAPI versions and connects findings to a manually maintained dependency graph so engineers can investigate downstream impact.

## Current features

- Register APIs and import OpenAPI 3.0 and 3.1 JSON or YAML specifications up to 5 MB.
- Compare imported versions and inspect classified findings, rule IDs, locations and old and new values.
- Register services, integrations and workflows. API and endpoint nodes are derived from the local catalog and imported contracts.
- Record, edit and remove directed relationships with confirmed or inferred status and evidence.
- Explore and arrange the graph, filter nodes and relationships, and inspect impact paths for saved comparisons.
- Generate local regression plans and export standalone TypeScript/Vitest packages with synthetic fixtures.

## Architecture

Next.js App Router serves the interface. React and TypeScript implement the workspace, with Tailwind CSS and shared UI styles. React Flow renders the dependency graph. Zod validates input, YAML and Ajv support specification parsing and validation, and the domain modules normalize and compare contracts. The impact engine traverses recorded relationships with cycle detection. The catalog lives in localStorage, while versions, comparisons and graph data live in IndexedDB.

- `src/app` contains routes.
- `src/features` and `src/components` contain interfaces and shared components.
- `src/domain/openapi`, `src/domain/dependencies` and `src/domain/regression` contain comparison, impact and regression planning logic.
- `src/data` contains browser persistence and fictional examples.
- `tests` and `e2e` contain Vitest and Playwright tests.

## Getting started

Use Node.js 24 and pnpm 11. The project pins pnpm in `package.json`.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000. For a production build, run `pnpm build` followed by `pnpm start`.

## Import and compare

1. In API Registry, add an API and open its details, or select **Load example API** for two fictional contracts.
2. Select **Import specification** for each version. Specification URLs are stored as references and are not fetched.
3. Choose the original and new versions and select **Compare versions**.
4. Expand a finding to inspect its evidence. Use Changes to reopen saved comparisons.

## Explore dependencies

1. Open Dependencies and select **Add component** to register a service, integration or workflow.
2. Select **Register dependency** and choose an upstream source and downstream target. Record evidence and mark the relationship confirmed or inferred.
3. Select a relationship to edit or remove it. Connect handles to register a relationship, or use the dialog. Drag nodes to save their positions.
4. For a field dependency, choose an endpoint and enable **Track a specific contract field**. Select an imported version and field.
5. Open a saved comparison and select **Analyze impact** to inspect recorded paths and their evidence. A confirmed relationship does not establish operational impact.

Use **Preview impact** on an API details page to simulate two versions without saving. Use **Export preview** in the Impact Explorer to review a report.

For the payment demonstration, select **Load payment example** in Dependencies. For another fictional graph and comparison, select **Load fictional example** in Dependencies, then open the Orders API comparison in Changes.

## Classification

The comparison engine uses directional rules. For example, narrowing accepted request values can break callers, while widening possible response values can break consumers. Unsupported or uncertain schema changes require review. Locations refer to the normalized contract and may differ from the original document. See [Compatibility rules](docs/compatibility.md) for scope and limitations. See [Dependency intelligence](docs/dependency-intelligence.md) for field tracking, traversal, migration and export details.

## Regression tests

Open a comparison and select **Generate regression tests**. Select findings and confirm consumer expectations, then review the plan in **Regression Tests**. Export a ZIP or individual files from the preview. The payment example demonstrates an optional removed field and a manual review scenario. See [Regression test intelligence](docs/regression-test-intelligence.md) for supported rules, package instructions and limitations.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
pnpm build
```

## Storage and limitations

Data stays in the current browser profile. Browser storage can be cleared or evicted, so retain original specifications separately. Normalized contracts and findings are retained locally. Avoid importing confidential contracts into shared browser profiles. Settings can clear the local workspace.

There is no authentication, shared tenant storage, cloud persistence, automatic monitoring or automated test generation. Dependencies are recorded manually. Impact results reflect the available graph and require verification with component owners. Schema comparison does not prove full JSON Schema equivalence.

## Roadmap

Potential next steps include authenticated multi-tenant persistence, access controls, integration discovery and richer remediation workflows. These are not implemented.

## Guided local analysis

Open `/demo/analyze` without signing in. Select two OpenAPI 3.0 or 3.1 JSON or YAML files, each up to 5 MB. Validation and comparison run in the browser. Normalized versions, findings, graph relationships and plans are stored in the current browser profile. Clearing site data removes them.

Use **Affected dependencies** to register a consumer against a finding. Removed fields reference the original version. API endpoint containment comes from imported specifications; consumer relationships are recorded separately. Downstream workflow relationships remain inferred unless explicitly confirmed.

Generated regression packages contain synthetic fixtures and Vitest checks. Review manual cases and integrate sanitized consumer data before relying on them for production compatibility. Unsupported schema constructs can require manual review.
