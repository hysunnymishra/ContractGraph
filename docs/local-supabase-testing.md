# Local Supabase verification

Use Node 24 and pnpm 11 with the repository lockfile. Install dependencies with `pnpm install --frozen-lockfile`. The project pins the Supabase CLI through the lockfile. Verification used CLI 3.8.0, PostgreSQL 17.12 and the experimental native runtime on Apple Silicon macOS. Native support is CLI and platform dependent. See the [official runtime guide](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes).

## Start and stop

From the repository root run `pnpm start:db:local`. It creates a fresh disposable directory under the system temporary directory, copies only the configuration, migrations and SQL tests, and starts the native runtime. The first start may download runtime binaries. No Docker installation is performed. The CLI may report a startup failure if native binaries or platform support are unavailable.

Set `CG_SUPABASE_SANDBOX` to the sandbox directory printed by the start command in your shell. Keep that directory until the stack is stopped. Do not set it to the repository or a hosted project. The runner uses a separate HOME and checks the sandbox marker, project configuration, runtime and loopback endpoints. It does not load the repository's environment files or link a hosted project. Local CLI credentials are held in the isolated runtime and are never printed by the test scripts.

Run `pnpm stop:db:local` to stop this stack. Sandbox files are retained for inspection. After stopping, remove only the disposable directory you created if desired.

## Checks

These commands require the running sandbox and the environment variable above.

- `pnpm test:db:local` runs pgTAP, Auth/Data API and concurrent transaction checks.
- `pnpm test:db:pgtap` runs the official CLI's local pgTAP workflow.
- `pnpm test:auth:local` registers fictional local users, exercises ordinary user JWTs and cleans up. Privileged credentials are used only for fixture confirmation and cleanup.
- `pnpm test:concurrency:local` uses separate bounded PostgreSQL sessions. Privileged sessions also test the last-owner trigger directly.
- `pnpm generate:db:types` replaces the generated public TypeScript schema from the local database.
- `pnpm inventory:db:local` prints catalog metadata. Redirect to a file to inspect or refresh the inventory.
- `pnpm check:database` runs supplementary in-process PGlite checks without a running stack.

The normal frontend tests do not require Supabase. A fresh start applies the eight migrations in timestamp order. Tests create fictional data and remove it or roll back. A failed cleanup can leave fixtures in the disposable stack, which can be stopped and replaced with a fresh sandbox.

## Troubleshooting

If checks reject the destination, verify the sandbox path and that the native stack is running. Do not substitute hosted URLs or keys. If startup fails, check CLI version and native runtime support using the official guide. The start script deliberately suppresses raw CLI output because it can contain credentials. Diagnose startup in the isolated sandbox with the official CLI, keeping output private.

Storage policies, production load, email delivery, hosted configuration and recovery procedures remain outside this verification. The application still uses its existing browser persistence. No browser data is migrated.
