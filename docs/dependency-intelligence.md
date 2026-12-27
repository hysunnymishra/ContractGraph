# Dependency intelligence

Edges point from an upstream producer to a downstream consumer. A field registration starts at an endpoint and records the API, imported version, method, path, direction, response status, media type and normalized schema pointer. Pointers follow the comparison engine's normalized locations, including `/items` for array elements. They can differ from the original source document after reference expansion.

A finding matches a field when its pointer equals, contains, or is contained by the registered pointer at a segment boundary, and the API, version, path and method match. Response status and media type are part of the pointer. Broad API and endpoint edges remain potential impact. A confirmed registration describes evidence of dependency and never establishes a runtime failure.

## Traversal

The engine walks outgoing edges from the affected API and endpoint. It expands each node, evidence status and precision combination at most once. Cycles are bounded by visited states and ancestor checks. Results are deduplicated per finding and node, preferring field matches and confirmed evidence. At most one alternate path is returned. Alternatives are representative and do not enumerate all possible routes. Missing nodes and disconnected components are skipped. Missing registrations can hide impact.

## Persistence

IndexedDB version 3 preserves the version and comparison stores and the graph workspace record. During upgrade from version 2, existing nodes without criticality receive `UNSPECIFIED`. Optional field locations and ownership remain absent on legacy records. Upgrade runs within the IndexedDB version-change transaction. Close other workspace tabs if the browser reports a blocked upgrade.

Preview impact reads the graph and compares the selected imported versions in memory. It does not save a comparison or change graph registrations. The graph editor saves changes in IndexedDB transactions. Undo covers the most recent relationship edit, creation or removal during the current graph session.

## Export

Review the JSON or Markdown preview before sharing. Exports exclude raw contracts, old and new schema values, free-form evidence, owner names and internal record IDs. Labels and locations are shortened and common credential formats are redacted. Automated redaction cannot recognize every sensitive string. Review the preview for your organization's data-handling requirements.

## Performance check

Run `pnpm exec vitest run tests/graph-performance.test.ts --reporter=verbose --disableConsoleIntercept`. This measures one finding on a synthetic graph with 1,000 nodes and 3,000 edges. It does not measure browser rendering or production workloads. Results depend on hardware, graph shape and the number of findings.
