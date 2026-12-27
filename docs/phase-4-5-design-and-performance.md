# Phase 4.5 design and performance

## Assessment

Baseline screenshots in [baseline](screenshots/phase-4-5/baseline/) showed a permanently reserved inspector, clipped graph labels and a wrapping toolbar. The updated workspace uses a contextual inspector, collapsible navigation, responsive actions, fit and fullscreen controls, and a searchable graph. The dashboard now uses actual workspace activity. Keyboard focus and Escape handling were improved.

Large graphs initially show a focused subset of 120 nodes when the graph exceeds 250 nodes. Search and Show all remain available. The original graph data is preserved.

## Browser measurements

Production Next.js server, Chromium 161.0.8219.4, Apple A18 Pro ARM64, macOS, 8 GiB RAM, Node 24.24.0, 1440 × 900 viewport. One sample per size. Times are milliseconds of Playwright wall time and include automation overhead.

| Nodes | Edges | Initial nodes | Render | Interactive | Show all | Search | Selection | Highlight | Layout | Console errors |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 50 | 150 | 50 | 96 | 137 | 96 | 37 | 38 | 48 | 53 | 0 |
| 100 | 300 | 100 | 90 | 135 | 90 | 41 | 35 | 40 | 96 | 0 |
| 250 | 750 | 250 | 131 | 202 | 131 | 70 | 61 | 113 | 90 | 0 |
| 500 | 1500 | 120 | 100 | 135 | 231 | 78 | 75 | 82 | 66 | 0 |
| 1000 | 3000 | 120 | 116 | 168 | 414 | 193 | 114 | 150 | 111 | 0 |

Render waits for the expected DOM node count and two animation frames. Interactive includes a fit-button click. Show all equals initial render for graphs of 250 nodes or fewer. Search includes filling and selecting a result. Selection clicks a node. Highlight waits for navigation and opacity changes. Layout waits for persisted positions. These are not GPU profiles or statistically stable latency estimates. Baseline screenshots document visual differences, but earlier timing methods differed and do not support a direct speedup claim.

To reproduce, build with `pnpm build`, start with `pnpm start --hostname 127.0.0.1 --port 3100`, then run `node scripts/graph-browser-benchmark.mjs` in a separate terminal. The screenshot script is `node scripts/capture-phase-4-5.mjs`.

## Verification

Lint, typecheck, unit tests (65), browser tests (17), build and git diff --check passed. Browser coverage includes responsive widths, sidebar persistence, inspector behavior, graph controls, keyboard interactions and impact highlighting. The 720 × 450 viewport checks a layout equivalent to a narrower effective viewport at 200% zoom; actual browser zoom was not tested. Accessibility certification and screen-reader testing remain outstanding.

## Screenshots

See [Phase 4.5 screenshots](screenshots/phase-4-5/) for the ten numbered views. Earlier Phase 4 screenshots remain intact. All screenshots use fictional demonstration data.

## Working tree inventory

The following inventory includes inherited uncommitted Phase 4 work alongside Phase 4.5 changes.

     M README.md
     M e2e/dependencies.spec.ts
     M src/app/changes/[id]/impact/page.tsx
     M src/app/dashboard/page.tsx
     M src/app/dependencies/page.tsx
     M src/app/globals.css
     M src/components/app-shell.tsx
     M src/data/intelligence-store.ts
     M src/domain/dependencies/impact.ts
     M src/domain/dependencies/model.ts
     M src/features/catalog/workspace-provider.tsx
     M src/features/dependencies/dependency-workspace.tsx
     M src/features/dependencies/graph-dialogs.tsx
     M src/features/dependencies/impact-report.tsx
     M src/features/intelligence/api-details.tsx
     M src/features/intelligence/comparison-details.tsx
    ?? docs/dependency-intelligence.md
    ?? docs/phase-4-5-design-and-performance.md
    ?? docs/screenshots/change-simulation.png
    ?? docs/screenshots/dependency-graph.png
    ?? docs/screenshots/field-registration.png
    ?? docs/screenshots/impact-explorer.png
    ?? docs/screenshots/mobile-graph.png
    ?? docs/screenshots/phase-4-5/01-dashboard.png
    ?? docs/screenshots/phase-4-5/02-api-registry.png
    ?? docs/screenshots/phase-4-5/03-api-comparison.png
    ?? docs/screenshots/phase-4-5/04-dependency-graph.png
    ?? docs/screenshots/phase-4-5/05-impact-explorer.png
    ?? docs/screenshots/phase-4-5/06-impact-simulation.png
    ?? docs/screenshots/phase-4-5/07-field-registration.png
    ?? docs/screenshots/phase-4-5/08-mobile-dashboard.png
    ?? docs/screenshots/phase-4-5/09-mobile-graph.png
    ?? docs/screenshots/phase-4-5/10-fullscreen-graph.png
    ?? docs/screenshots/phase-4-5/baseline/dashboard.png
    ?? docs/screenshots/phase-4-5/baseline/dependencies.png
    ?? e2e/advanced-dependencies.spec.ts
    ?? e2e/product-usability.spec.ts
    ?? scripts/capture-phase-4-5.mjs
    ?? scripts/graph-browser-benchmark.mjs
    ?? src/data/payments-demo.ts
    ?? src/domain/dependencies/layout.ts
    ?? src/domain/dependencies/locations.ts
    ?? src/domain/dependencies/report.ts
    ?? src/features/dependencies/field-picker.tsx
    ?? src/features/dependencies/impact-explorer.tsx
    ?? src/features/dependencies/impact-simulation.tsx
    ?? tests/advanced-dependencies.test.ts
    ?? tests/graph-performance.test.ts
