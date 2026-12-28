# Changelog

Notable product changes are recorded here. Dates refer to the release work, not package-version numbering.

## 2026-12-28 — Clearer dependency explorer and release polish

### Landing page and accessibility

- Replaced the disconnected preview cards with a connected, responsive dependency graph inside a dark frosted-glass panel.
- Showed the endpoint, the changed response field, a direct service consumer, an indirect workflow and a service that consumes a different field.
- Added clickable node explanations, a one-click simulation and reset, text labels for impact, keyboard focus and reduced-motion support.
- Aligned the simulation with the existing payment fixture rather than inventing a refund workflow. The full example retains its additional registered and inferred dependencies.
- Linked the preview directly to the complete sample comparison. The preview focuses on a single field finding and does not predict or prove a production outage.

### Verification and documentation

- Updated landing interaction, field-specific dependency and responsive-layout regression tests.
- Updated the README with live access links, the actual example, no-account flow and local setup.
- Clarified the account-free Netlify deployment instructions and responsible security reporting.

## 2026-12-28 — Account-free product redesign

- Introduced the ContractGraph mark, favicon, navy/mint visual identity and new landing-page hierarchy.
- Unified public and workspace typography, navigation and actions; replaced account entry points with direct analyzer access.
- Redirected legacy account URLs to the analyzer without preserving stale query parameters; retained historical Supabase implementation and database migrations without changing hosted database settings.
- Added existing API identity selection during comparison to preserve version history and registered dependency context.
- Corrected overview counts and clarified supported comparison coverage, unknown dependencies and synthetic regression-test limitations.
- Validated lint, TypeScript, 113 unit tests, the production build and the live sample comparison, impact and test-plan workflow.
