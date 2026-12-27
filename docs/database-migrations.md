# Database migrations

Apply migrations in timestamp order in an isolated Supabase environment first.

1. Identity creates profiles and organizations.
2. Membership creates memberships, invitations and workspaces.
3. Catalog creates APIs and immutable normalized versions.
4. Comparisons creates comparisons and findings.
5. Dependencies creates components, relationships and field registrations.
6. Regression creates plans and cases.
7. Activity creates the event log.
8. Security adds helper functions, triggers, explicit grants and RLS policies.

Each table enables RLS and revokes application grants in its creation transaction. The final migration opens only the required operations. SQL migrations do not create Storage buckets or connect the application to PostgreSQL.

## Local verification

Run `pnpm check:database` for fast supplementary PGlite checks. The shim supplies minimal Auth and pgTAP functions and cannot verify real Auth, PostgREST or concurrent sessions. For native Supabase verification, type generation and isolation instructions see [local testing](local-supabase-testing.md).

Each creation migration enables RLS and revokes application grants in the same transaction. The final security migration grants access only after policies and triggers are installed. Failed migrations roll back their own changes.

## Recovery and coexistence

Migrations are forward-only. Back up and rehearse restoration before applying to any shared environment. Prefer a reviewed corrective migration. Destructive rollback may lose history and requires a tested backup and explicit approval.

The browser remains on IndexedDB v4 and localStorage. No migration reads or uploads browser records. Future cloud import needs a user-selected destination, preview, explicit consent, ID mapping, transaction, idempotency and verification. Retain local originals until the user chooses deletion.

Public TypeScript types are generated from the verified local schema. Before production, resolve retention and deletion policies, invitation delivery, Storage access and API request limits.
