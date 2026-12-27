# Regression test intelligence

Open a saved comparison and select **Generate regression tests**, or start from a finding, Impact Explorer or a dependency. Select findings and explicitly confirm applicable consumer expectations. Generate a plan, inspect scenarios and fixtures, and use **Export preview** to download a ZIP or individual file. Plans remain available in **Regression Tests** after refresh. Regeneration creates a new plan. Compare newer versions first when a historical plan is outdated.

## Architecture

The OpenAPI importer produces normalized facts and directional comparison findings. The dependency engine resolves recorded paths and field matches. `src/domain/regression/planner.ts` combines these inputs without modifying them. The fixture module builds bounded synthetic values and checks supported constraints. The export module creates fixed TypeScript templates, separate JSON data and a ZIP using fflate. Imported strings never become executable source.

Plans contain version and finding references, consumer selections, service IDs, limitations and finding coverage. IndexedDB version 4 adds a separate `regressionPlans` store without rewriting versions, comparisons, graph relationships or positions. Saving uses an add transaction so an existing plan cannot be overwritten. Deletion requires confirmation. Browser storage remains subject to eviction.

## Generation scope

- Removed response properties generate checks when originally required or explicitly required by a selected registered consumer. Optional properties without that expectation require review.
- Supported primitive type, enum, nullability, numeric and length changes use directional checks. Request checks use previously valid synthetic inputs against proposed constraints. Response checks compare proposed synthetic values with the original expectation.
- Nested objects and arrays use bounded normalized schemas where supported. Added required request properties use a containing object. Required parameters and bodies use a synthetic omission check. Removed endpoints and operations use a presence flag for an offline provider contract check.
- Response status behavior, live availability, unsupported composition, recursive schemas, unknown keywords, unavailable references and cases without a bounded witness require manual review. Non-breaking changes do not automatically justify a regression test.
- No rename inference or replacement field invention is performed. Synthetic checks cannot establish that a live integration works.

Fixtures use fixed primitive values and a restricted set of enum strings. Unsupported formats, arbitrary enum strings and potentially sensitive property names require manual input. Bounds limit nesting, string lengths and array sizes. Constraint support is intentionally partial. Review all exported content before sharing.

## Export

Packages contain README.md, package.json, tsconfig.json, scenario-NNN.test.ts, fixture-NNN.json, findings.json and manual-review.md. The manifest uses opaque finding references and omits raw workspace identifiers, specifications and evidence. Archive entries have flat, validated names. Tests use the compatible baseline by default.

```bash
npm install
npm run typecheck
npm test
CG_FIXTURE=candidate npm test
```

The last command deliberately fails for the fictional removed payment field. A failure indicates a synthetic contract mismatch. Replace the JSON fixture values with sanitized inputs and preserve the independent expected constraints. For presence checks, replace the flag with the result of inspecting the relevant sanitized contract. Connect real provider behavior in your own integration harness.

## Coverage and limitations

Finding coverage is the number of selected findings with at least one generated scenario divided by selected findings. It is neither code coverage nor execution status. No generated code runs inside ContractGraph. The planner searches a bounded set of values for breaking changes and requests manual review if it cannot establish a witness. It does not implement a complete JSON Schema validator or infer runtime behavior.

## Demonstration

Load the payment example from Dependencies, open its comparison in Changes, select the Payment Service expectation and generate a plan. The removed optional payment_status produces a consumer check. The removed response status requires manual review. Screenshots are in [Phase 5](screenshots/phase-5/).
