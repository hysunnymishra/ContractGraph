# Supabase client infrastructure

Local browser mode remains the default. No application data is sent to Supabase by the existing workspace. No tables, migrations or login UI are configured.

## Configuration

Set the hosted project HTTPS URL and publishable key in the ignored `.env.local`. Use the values from the project's Connect dialog. Never use a secret key, service-role key, database password or connection string here.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Public variables are included in browser bundles at build time. Restart the development server or rebuild after changing them. The validator currently accepts hosted `*.supabase.co` origins and `sb_publishable_` keys. Custom domains and legacy keys require an explicit future configuration change.

Run the read-only check with

```bash
pnpm check:supabase
```

It loads `.env.local` and respects existing process environment variables. It requests public Auth settings with the publishable key and reports HTTP or network failures without printing credentials. A successful response establishes endpoint reachability. It does not establish user identity, RLS permissions or database access.

## Boundaries

- `src/lib/supabase/env.ts` validates public configuration.
- `browser.ts` creates the browser client on demand.
- `server.ts` creates a request-scoped server client using Next.js cookies.
- `src/proxy.ts` refreshes existing session cookies using `getClaims()` and propagates cache-control headers. Requests without session cookies and unconfigured installations skip Supabase.
- The proxy does not authorize application operations. Future server actions and RLS policies must enforce tenant access independently.

This follows the [Supabase Next.js SSR client guide](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs).
