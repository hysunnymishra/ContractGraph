# Database architecture

The eight migrations define a Supabase PostgreSQL schema verified on the isolated native local runtime. The application still uses localStorage and IndexedDB v4. Nothing uploads browser data. No hosted migration has been applied.

```mermaid
erDiagram
  profiles }o--|| auth_users : identifies
  organizations ||--o{ organization_members : contains
  organizations ||--o{ invitations : issues
  organizations ||--o{ workspaces : contains
  workspaces ||--o{ apis : contains
  apis ||--o{ api_versions : versions
  api_versions ||--o{ comparisons : baseline_or_candidate
  comparisons ||--o{ comparison_findings : produces
  workspaces ||--o{ components : contains
  components ||--o{ dependency_relationships : endpoints
  dependency_relationships ||--o{ field_dependencies : qualifies
  api_versions ||--o{ field_dependencies : anchors
  comparisons ||--o{ regression_test_plans : informs
  regression_test_plans ||--o{ regression_test_cases : contains
  comparison_findings ||--o{ regression_test_cases : traces
  organizations ||--o{ activity_events : records
```

## Storage choices

Profiles link to Auth users. Organizations own workspaces and memberships. All workspace records carry both tenant and workspace IDs. Composite foreign keys enforce matching scope and, for comparisons, matching API versions. Components represent API, endpoint, service, integration and workflow nodes. Positions live on components. A relationship can carry multiple version-specific field registrations. Duplicate edges and duplicate field registrations are rejected.

Versions retain normalized facts as JSONB. Findings keep old and new values as JSONB. Plans retain metadata and source snapshots; cases retain assertions, synthetic fixtures and review limitations. Impact traversal remains computed. Original specifications are not stored by these migrations. The optional private object path is metadata only and grants no Storage access.

Normalized contracts are limited to 16 MiB of serialized JSON text. Plan snapshots and individual case fixtures/assertions are limited to 1 MiB each. Import validation should enforce tighter request limits before database submission. Metadata has separate smaller bounds.

## Integrity and lifecycle

UUIDs identify records. Workspace, API, component and relationship keys use composite references where scope matters. Version pairs must differ and belong to the same API. Field registration checks the source endpoint and the normalized fact, direction, status and optional media type. Versions, comparisons, findings, plans and cases reject updates. Ordinary clients cannot delete these records or APIs. Workspace and organization deletion intentionally cascade to their contents, including activity. Archive/export and retention requirements must be agreed before production use.

Workspace, component and relationship update RPCs require an expected revision and increment it atomically. A stale revision raises SQLSTATE 40001. API metadata updates currently use last-write-wins semantics. High-contention API metadata may need revisions too.

Indexes follow membership lookup, tenant-scoped foreign keys, API comparison history, graph target traversal, field version lookup and activity time queries. Measure query plans before adding indexes for scale.

Activity triggers record operation, entity ID and authenticated actor without raw payloads. Organization deletion removes the audit history. Production retention, legal hold and external audit export require a separate policy and design.

## Verified inventory

The local catalog contains 15 application tables in `public`. The earlier count of 14 was an inventory error. Graph positions are stored on components and impact traversal is computed, so neither requires another table. See [the catalog inventory](database-inventory.md) for exact constraints, foreign keys, indexes, policies, grants, triggers and helpers.
