# Authentication and onboarding

ContractGraph uses Supabase email/password Auth with the Next.js SSR cookie clients. The proxy refreshes session cookies with `getClaims`; protected pages and server actions independently verify the user with `getUser`. Membership and workspace queries run with that user's session and existing RLS policies.

The public landing page lives at `/`. Login, signup, confirmation instructions, recovery and onboarding have dedicated routes. `/dashboard` lists authorized organizations and workspaces. Workspace detail reads are protected by RLS and return 404 for inaccessible IDs. The dashboard does not yet persist product contracts or graphs to Supabase.

## Flow

Signup and recovery request the default Supabase verification link with a redirect to `/auth/callback`. The SSR SDK exchanges the returned PKCE code using the initiating browser's cookie. Recovery requires the SDK's recovery event and a signed, email-bound, ten-minute server intent before a user-bound recovery cookie is issued. Successful replacement signs out sessions and returns the user to login. The optional `/auth/confirm` route also supports custom token-hash templates. Both routes redirect only to fixed internal destinations. See [Supabase configuration](supabase-auth-configuration.md) for hosted settings and same-browser requirements.

After authentication, membership lookup selects the dashboard or onboarding. The existing organization RPC creates the organization and owner atomically. Workspace insertion uses a deterministic, server-keyed identifier. Retries recover the same organization and workspace after interruption or simultaneous submissions. The server never accepts a user ID or role from the form. Keep the signing secret stable while onboarding is in progress.

Signup, confirmation resend and recovery display a rate-limit message when Supabase returns an email limit code or HTTP 429. The form honors a valid `Retry-After` when available. Without it, the application does not estimate a reset time or retry automatically. Non-password fields remain populated after an error.

The existing local application lives under `/demo`. Its original browser storage keys and IndexedDB records are preserved. Demo routes do not use authenticated workspace data or upload browser records. Legacy feature URLs redirect to the corresponding demo routes.

## Local preview

For an isolated preview without hosted credentials, run `pnpm start:db:local`, set `CG_SUPABASE_SANDBOX` to the printed sandbox directory, then run `pnpm preview:auth:local`. Open http://localhost:3000. The preview generates a server-only signing secret in the disposable sandbox and uses its local mail capture. Inspect the mail service through the local CLI status in the isolated sandbox without sharing credentials. Stop the preview with Ctrl+C, then run `pnpm stop:db:local`.

For actual access-token expiry testing, start a separate sandbox with `CG_SHORT_AUTH_SESSIONS=1 pnpm start:db:local`, then run the browser test with `CG_TEST_EXPIRED_SESSIONS=1`. This waits for the short-lived token to expire and verifies both refresh and revoked-session handling.

Run `pnpm test:auth:browser` with the same sandbox variable and port 3000 free to exercise real local email capture, signup, login, expiry, onboarding races, RLS, recovery and demo isolation. Set `CG_CAPTURE_SCREENSHOTS=1` to regenerate the documentation images and product preview. This browser test creates and removes fictional users. Run `pnpm test:db:local` for the database suite.

For a separately configured Supabase project, use the environment settings in [Supabase configuration](supabase-auth-configuration.md). Never use hosted credentials for automated tests.

To regenerate Phase 6.4B screenshots, set the isolated sandbox variable and run
`CG_AUTH_PRODUCTION=1 CG_CAPTURE_PHASE_64B=1 pnpm test:auth:browser`.
This builds a separate local-only production preview in `.next-local-auth` and saves images under `docs/screenshots/phase-6-4b/`. It uses fictional accounts and the local mail catcher. Keep port 3000 free.
