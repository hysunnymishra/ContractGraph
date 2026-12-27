# Supabase Auth configuration

These are manual settings. No hosted settings are changed by the application or test scripts.

## Application environment

Set the following through your local or deployment secret configuration.

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` identify the Supabase project.
- `APP_URL` is the trusted application origin, such as `http://localhost:3000` in development or the HTTPS production origin.
- `AUTH_FLOW_SECRET` is a stable server-only random key encoded as base64 or base64url. The code requires at least 43 encoded characters and 32 decoded bytes, with a maximum encoded length of 256. Generate 48 random bytes as shown below. The code validates format and length, not randomness. Never prefix it with `NEXT_PUBLIC_` or commit it.

Set `APP_URL=http://localhost:3000` for local development. An explicit origin is required. HTTP is permitted for loopback development only. Production requires HTTPS. Local demo mode works without Supabase configuration.

## Auth dashboard

Enable email/password signups and email confirmation. Set the minimum password length to 8 and align any additional password rules with the form guidance. Configure a production SMTP provider, rate limits and email security before launch.

Set the Site URL to `http://localhost:3000` for development. Add these exact redirect URLs to the allowlist.

- `http://localhost:3000/auth/callback`
- `http://localhost:3000/auth/confirm`
- `http://localhost:3000/reset-password`

For production, use the HTTPS application origin and corresponding exact URLs. Maintain separate development and production projects where possible.

## Email templates

In Authentication → Email Templates, replace the Confirm signup body with

```html
<h2>Confirm your ContractGraph account</h2>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=signup">Confirm email</a></p>
```

Replace the Reset password body with

```html
<h2>Reset your ContractGraph password</h2>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=recovery">Choose a new password</a></p>
```

Set the subjects to “Confirm your ContractGraph account” and “Reset your ContractGraph password”. The matching local templates are in `supabase/templates/`. Ensure Site URL has no trailing slash. Do not substitute the default ConfirmationURL for these token-hash links.

See [Supabase SSR guidance](https://supabase.com/docs/guides/auth/server-side/nextjs) and [email template documentation](https://supabase.com/docs/guides/auth/auth-email-templates). Test actual email delivery and redirect configuration in an authorized environment before production.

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

Set the two public Supabase values from the development project's dashboard directly in your local environment file. Keep the signing key stable across application instances. Email confirmation and matching templates are required for the confirmation flow. A custom SMTP provider is recommended for reliable hosted delivery and required for delivery to arbitrary recipients when the default provider restricts recipients. Check provider rate limits and configure allowed recipients for development. The application requires passwords of 8–72 characters. Set the provider minimum to 8 and avoid incompatible additional rules. For development, test with an authorized recipient and inspect the received links. The isolated local Supabase mail catcher can exercise the flows without sending real email.
