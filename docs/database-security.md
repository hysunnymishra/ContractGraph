# Database security

RLS is enabled and API grants are revoked as each table is created. The final migration grants only the operations described in [tenant permissions](tenant-permissions.md). Membership in `organization_members` is the authorization source. User-editable Auth metadata is never consulted.

Private `has_role` and `is_member` functions use SECURITY DEFINER to avoid recursive membership policies. They inspect only the caller's membership. Their schema is outside the default Data API exposure. Authenticated callers receive schema usage and execution on these two functions only. Other private functions are triggers with no direct execution grant.

Public RPCs are explicitly executable by authenticated users. Organization creation inserts the first owner atomically. Membership changes, ownership transfer, invitations and revision updates validate the caller. Organization row locks serialize membership changes. A trigger prevents removal or demotion of the last owner while the organization exists. Invitations require an unexpired hash and a confirmed matching Auth email. Generate a high-entropy token outside the database, store only its SHA-256 hash, and deliver it through a trusted channel. Treat the hash as sensitive too. Invitation SELECT grants exclude the hash.

All privileged functions set an empty search path and qualify application objects. Function execution is revoked from PUBLIC and anon. The application must verify sessions server-side and use the user's JWT for ordinary queries. Never expose service-role credentials in browser code. No private Storage bucket or policy is created in this phase.

Audit triggers derive actor identity from `auth.uid()` and do not accept client-supplied event payloads. Clients have read-only access to authorized activity. Events record fixed operation names and IDs. Privileged database operators can still alter data. Production tamper resistance requires an external audit sink and operational controls.

The SQL schema does not validate all OpenAPI semantics or prove findings are authentic. Server-side validation and request limits are required before connecting application writes. Local Auth and Data API integration tests exercise real user JWTs and RLS. The supplementary PGlite shim does not emulate JWT signature verification, Storage policies or PostgREST. See [local testing](local-supabase-testing.md).
