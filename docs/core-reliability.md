# Core reliability verification

The local analysis workflow stores imported contracts and comparisons in IndexedDB. Workspace metadata remains in localStorage. Browser data can be removed by clearing site data. Settings offers a JSON backup download. There is no restore UI yet. Imports are not automatically uploaded.

## Verification

The independent fictional payment, order, customer, subscription and inventory scenarios each assert an expected finding. All five expected findings matched, with zero false positives and zero false negatives within these selected assertions. This is not a general precision or recall estimate.

The desktop and mobile browser journey covers importing two specifications, comparison, dependency registration and evidence, regression package download, and reopening saved analysis. The exported fictional package was extracted and typechecked. Its compatible and unrelated-change cases passed. Missing fields, incorrect types and tampered metadata with incompatible payloads failed as expected. Generated tests require integration with the consumer's real test data and clients.

## Synthetic measurements

The opt-in benchmark ran three times per size on this machine. Values below are observed ranges in milliseconds. Each workload contains 10, 50 or 150 paths. The impact benchmark uses an empty graph, so it does not measure traversal of a populated production graph.

| Operation | 10 paths | 50 paths | 150 paths |
| --- | ---: | ---: | ---: |
| Blob read | 0.02–0.06 | 0.03–0.05 | 0.09–0.18 |
| Parse pair | 0.36–2.14 | 1.36–2.14 | 2.73–6.90 |
| Compare | 0.07–0.30 | 0.33–0.42 | 0.99–1.04 |
| Impact | 0.01–0.14 | 0.03–0.05 | 0.07–0.10 |
| Generate plan | 0.13–0.91 | 2.35–3.85 | 26.79–29.92 |
| Export archive | 1.48–4.96 | 4.27–5.28 | 11.29–13.19 |
| Browser comparison journey | 216–268 | 210–219 | 212–219 |
| Maximum timer delay in browser | 5–14 | 2–7 | 2–6 |

Browser elapsed time includes Playwright interaction and navigation overhead after clicking Compare. These synthetic measurements do not establish a production latency guarantee or a before/after speedup.

Run the opt-in benchmarks with `CG_BENCHMARK=1 pnpm exec vitest run tests/product-performance.test.ts --reporter=verbose --disableConsoleIntercept` and `CG_BENCHMARK_UI=1 pnpm exec playwright test e2e/core-performance.spec.ts`.

## Screenshots

Fictional demonstration data is used in [desktop](screenshots/core-reliability/summary-1440.png) and [mobile](screenshots/core-reliability/summary-390.png) comparison screenshots. The [upload](screenshots/core-reliability/upload-1440.png) and [impact](screenshots/core-reliability/impact-1440.png) screenshots show the same workflow.

## Release checkpoint

The isolated Next.js webpack development server and production build both passed the desktop and mobile journeys. An earlier intermittent development worker startup failure could not be reproduced during the checkpoint, so its root cause remains unconfirmed. The worker sends a readiness message before receiving input. Cancellation terminates the worker, and a 30-second watchdog reports a timeout. The worker recovery browser test covers cancellation, malformed input, retry and serving the worker JavaScript asset.

The two normally skipped tests are opt-in synthetic benchmarks, one for domain operations and one for browser responsiveness. Both were executed successfully with the commands above using isolated local resources. No hosted authentication or customer data is needed.

The production browser test verifies the emitted worker asset is served locally. Netlify must serve the complete Next.js build, including `_next/static` assets. The existing [Netlify deployment guidance](netlify-deployment.md) applies. A deployed Netlify runtime has not been tested at this checkpoint.
