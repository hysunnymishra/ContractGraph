# Phase 7 release candidate

The no-login analyzer at `/demo/analyze` validates OpenAPI 3.0 and 3.1 JSON/YAML locally in workers. It retains normalized contracts, comparisons, dependency records and regression plans in browser storage. Keep original files separately because browser data may be cleared.

Guided registration associates a consumer with a validated field location. A removed field uses the original version. A downstream workflow is inferred unless the user separately confirms that relationship. API-to-endpoint containment is derived from imported contracts and is not a registered consumer edge. Impact represents recorded potential dependencies, with cycle handling and incomplete coverage possible.

Generated tests use synthetic fixtures. Review unsupported changes and integrate actual sanitized consumer expectations. See [compatibility rules](compatibility.md) and [regression test intelligence](regression-test-intelligence.md).

## Verification

Use Node 24 and the pinned pnpm version. Run `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm exec playwright install chromium`, `pnpm test:e2e`, `pnpm build` and `pnpm check:database`. The database check uses a PostgreSQL shim and does not verify hosted Auth or pgTAP.

The release screenshots are in [phase-7-3](screenshots/phase-7-3/). Browser tests use isolated local servers with hosted credentials cleared. The generated ZIP was independently extracted, typechecked and executed against compatible and missing-field fixtures. The incompatible fixture failed as expected.

The opt-in benchmarks use `CG_BENCHMARK=1 pnpm exec vitest run tests/product-performance.test.ts --reporter=verbose --disableConsoleIntercept` and `CG_BENCHMARK_UI=1 pnpm exec playwright test e2e/core-performance.spec.ts`.

## Limitations

Browser-local records are not shared across profiles. Generated checks do not execute against a live provider. Firefox and WebKit require their respective Playwright browser installations. Hosted authentication and Netlify deployment are outside this local verification.
