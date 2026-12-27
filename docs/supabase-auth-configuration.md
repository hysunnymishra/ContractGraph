# Supabase Auth configuration

These are manual settings. No hosted settings are changed by the application or test scripts.

## Application environment

Set the following through your local or deployment secret configuration.

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` identify the Supabase project.
- `APP_URL` is the trusted application origin, such as `http://localhost:3000` in development or the HTTPS production origin.
- `AUTH_FLOW_SECRET` is a stable server-only random key encoded as base64 or base64url. The code requires at least 43 encoded characters and 32 decoded bytes, with a maximum encoded length of 256. Generate 48 random bytes as shown below. The code validates format and length, not randomness. Never prefix it with `NEXT_PUBLIC_` or commit it.

Set `APP_URL=http://localhost:3000` for local development. An explicit origin is required. HTTP is permitted for loopback development only. Production requires HTTPS. Local demo mode works without Supabase configuration.

## Auth dashboard

Enable email/password signups and **Confirm email**. Set the minimum password length to 8 and align additional password rules with the form guidance. Keep confirmation enabled. Configure rate limits and review the built-in email provider's recipient restrictions and delivery limits. Custom SMTP is optional for this development flow and recommended for production delivery.

Set the Site URL to `http://localhost:3000`. Add these exact redirect URLs to the allowlist.

- `http://localhost:3000/auth/callback`
- `http://localhost:3000/auth/confirm`
- `http://localhost:3000/reset-password`

The default signup and recovery emails link to Supabase's verification endpoint. The application requests `/auth/callback` as the redirect destination. Supabase returns a one-time code, which the SSR SDK exchanges using the PKCE verifier stored in the initiating browser. Open the email in that same browser and profile. A different device, cleared cookies, expired or used links require a new request. Recovery additionally requires a short-lived signed, email-bound intent and a verified recovery event. An ordinary session or URL parameter cannot authorize a password change.

No template edits or paid email service are required for this flow. Supabase's built-in provider sends only to addresses belonging to the project's organization team and has a very low rate limit. It is intended for demonstration and development. Configure custom SMTP and appropriate rate limits when wider delivery is needed. Disable email link tracking if it rewrites verification links. Email scanners may consume one-time links.

The optional files in `supabase/templates/` support the existing token-hash verification route when custom templates are available. They are unnecessary for hosted default emails. Use HTTPS and the corresponding exact origins and redirects in production. Keep development and production projects separate.

See [Supabase email delivery restrictions](https://supabase.com/docs/guides/auth/auth-smtp) and the official [PKCE flow](https://supabase.com/docs/guides/auth/sessions/pkce-flow), [password authentication](https://supabase.com/docs/guides/auth/passwords), and [email templates](https://supabase.com/docs/guides/auth/auth-email-templates) documentation.

## Development

For the hosted development project, configure `.env.local` and run `pnpm dev`. Use an allowed recipient and open the link in the browser that requested it. The application does not change hosted settings.

For isolated local testing, run `CG_DEFAULT_AUTH_EMAILS=1 pnpm start:db:local`, set `CG_SUPABASE_SANDBOX` to the printed directory, and run `CG_DEFAULT_AUTH_EMAILS=1 pnpm test:auth:browser`. This uses the local mail catcher and fictional accounts. Stop the sandbox with `pnpm stop:db:local` with the same sandbox variable.

## Generate a local signing key on macOS

Run this in the project root. It preserves any existing nonempty key and other environment values, creates the file with restricted permissions if absent, and prints no secret.

```sh
python3 - <<'PYKEY'
import os, pathlib, re, secrets
path = pathlib.Path(".env.local")
text = path.read_text() if path.exists() else ""
match = re.search(r"(?m)^AUTH_FLOW_SECRET=(.*)$", text)
if not match:
    text += ("\n" if text and not text.endswith("\n") else "") + "AUTH_FLOW_SECRET=" + secrets.token_urlsafe(48) + "\n"
elif not match.group(1).strip():
    text = text[:match.start()] + "AUTH_FLOW_SECRET=" + secrets.token_urlsafe(48) + text[match.end():]
else:
    raise SystemExit("Existing signing key preserved.")
fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
with os.fdopen(fd, "w") as stream:
    stream.write(text)
os.chmod(path, 0o600)
PYKEY
```

Set the two public Supabase values from the development project's dashboard directly in your local environment file. Keep the signing key stable across application instances. Email confirmation is required for the confirmation flow. A custom SMTP provider is recommended for reliable hosted delivery and required for delivery to arbitrary recipients when the default provider restricts recipients. Check provider rate limits and configure allowed recipients for development. The application requires passwords of 8–72 characters. Set the provider minimum to 8 and avoid incompatible additional rules. For development, test with an authorized recipient and inspect the received links. The isolated local Supabase mail catcher can exercise the flows without sending real email.
