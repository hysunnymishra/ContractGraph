# ContractGraph

ContractGraph is an API and integration dependency intelligence workspace. Phase 2 adds local OpenAPI imports, version management and evidence based contract comparisons to the Phase 1 application.

## Start locally

Use Node.js 24 and pnpm 11.

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000.

## Try a comparison

1. Open API Registry and select **Load example API** to import two fictional customer specifications.
2. Open **Example Customer API** and select **Compare versions**.
3. Expand a change to inspect its rule, pointer and values. Use the filters to focus on an operation or classification.
4. Open Changes to revisit saved comparisons.

For your own specifications, register an API, open its details and use **Import specification**. JSON and YAML files for OpenAPI 3.0.x and 3.1.x are supported up to 5 MB. Specification URLs in the registry remain references and are never fetched.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

For browser tests, install Chromium once.

```bash
pnpm exec playwright install chromium
pnpm test:e2e
```

## Structure

- `src/app` contains routes and shared styles.
- `src/components` contains reusable interface components.
- `src/features` contains catalog and intelligence interfaces.
- `src/domain/openapi` contains parsing, normalization, comparison and rules.
- `src/data` contains localStorage catalog persistence, IndexedDB intelligence storage and examples.
- `tests` and `e2e` contain unit and browser tests.

See [Compatibility rules](docs/compatibility.md) for classification policy and supported scope.

## Local data

The API catalog uses browser localStorage. Imported contracts and comparison results use IndexedDB. Settings can clear both stores. Data is local to the browser and is not shared with other users. The normalized contract is retained for reproducible comparisons. Keep the original file separately for fields outside the comparison scope.

The workspace starts with labelled demonstration data. Monitoring, dependency editing, authentication and shared persistence remain future work. Supabase is unconfigured and no external services are required.
