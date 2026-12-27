# Netlify deployment preparation

Use Netlify's automatic Next.js adapter with the full server runtime. The App Router, SSR, Server Actions, route handlers, dynamic routes and static assets use the normal `next build` output. Do not configure `output: export` or run `next export`. The adapter handles functions, assets and routing. The application uses `src/proxy.ts` for Supabase cookie refresh; protected routes also verify users server-side. Verify cookie refresh and redirects on the deployed runtime before launch.

## Build settings

- Base directory is the repository root.
- Build command is `pnpm build`.
- Publish directory is `.next`, as detected by Netlify's Next.js integration.
- Node.js is 24. The `packageManager` field pins pnpm and `pnpm-lock.yaml` is committed.
- Keep automatic Next.js adapter detection enabled. No extra adapter package or static export is needed.

Netlify documents [Next.js support](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) and [dependency detection](https://docs.netlify.com/build/configure-builds/manage-dependencies/). The adapter supports middleware with limitations for Node.js filesystem and native addons. The proxy uses request cookies and the Supabase client without filesystem access.

## Environment variables

Configure values in the Netlify environment settings. Make variables available to builds and server functions. Never commit environment values.

| Name | Visibility | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Hosted Supabase project origin |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Supabase publishable key |
| `APP_URL` | Server-only | Canonical HTTPS application origin without a path |
| `AUTH_FLOW_SECRET` | Server-only | Stable cryptographically random signing secret meeting the application's validation requirements |

Use the production HTTPS origin for `APP_URL`. Generate the signing secret securely outside the repository. Public variables are inlined at build time, so rebuild after changing them. Configure Supabase's Site URL and exact callback and confirmation redirect allowlist for that origin before enabling hosted authentication.

Netlify environment values can be inherited across deploy contexts. Set these variables for Production only, or use a separate Supabase project and signing secret for explicitly authorized previews. Remove global values and ensure deploy previews and branch deploys cannot inherit production values. With variables absent, authentication fails closed and the local demo remains available. See [Netlify environment contexts](https://docs.netlify.com/build/environment-variables/overview/).

## Launch checks

Confirm the build runs with Node 24 and the pinned pnpm version. Check signup, confirmation, recovery, cookie refresh and sign-out against the intended project with authorized test recipients. Check Supabase email limits and redirect settings. Hosted behavior has not been verified by the local build. The authenticated dashboard currently exposes organizations and workspaces; intelligence data remains browser-local in the demo.
