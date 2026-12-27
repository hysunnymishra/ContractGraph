# Authentication security

- Server actions validate inputs with Zod and use the publishable key with the caller's cookie session. Server-side authorization uses verified users and database RLS.
- The proxy refreshes cookies and passes the Supabase cache headers through. Protected routes are dynamic and must never be served from a shared response cache.
- Authentication callbacks accept only supported token types or a PKCE code. Redirect destinations are fixed internal paths. Application URLs come from trusted configuration.
- Recovery requires a signed, user-bound, ten-minute HTTP-only cookie. It uses Secure on HTTPS and SameSite=Lax. The cookie is cleared after password replacement or sign-out.
- Onboarding identifiers are derived using HMAC with a server-only secret. Organization creation assigns ownership through the existing database RPC. No role is taken from signup metadata.
- Signup metadata contains the display name only. Passwords and tokens are never written to application storage or application logs.
- Configure rate limits, email delivery and abuse protection in Supabase. The resend cooldown is a UX aid and does not replace server rate limits.

Use HTTPS in production, restrict redirect allowlists and protect the signing secret. Redact query strings on authentication routes in reverse proxy and observability logs because verification URLs contain one-time credentials. Email scanners may consume one-time links before the user opens them. Production email deliverability and hosted policy settings require separate verification.

Demo data remains in browser storage and may be accessible to other users of the same browser profile. Clearing demo data is an explicit local action.
