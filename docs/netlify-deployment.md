# Netlify deployment

**Production:** [contractgraph.netlify.app](https://contractgraph.netlify.app/)  
**Source:** [hysunnymishra/ContractGraph](https://github.com/hysunnymishra/ContractGraph)

The public product runs without sign-in or a cloud workspace. OpenAPI analysis, dependency registration and test generation run in the browser. No Supabase configuration is required for the public analyzer.

## Build settings

- Base directory: repository root.
- Build command: `pnpm build`.
- Publish directory: `.next`, as detected by Netlify's Next.js integration.
- Node.js: 24. The `packageManager` field pins pnpm; `pnpm-lock.yaml` is committed.
- Keep Netlify's automatic Next.js adapter detection enabled. Do not set `output: export` or run `next export`; legacy redirect routes and dynamic workspace routes use the Next.js runtime.

Existing production settings do not need to change for the landing page or browser-local workflow. Deploy previews may be protected by Netlify independently of the public site.

## Environment configuration

The public product can build and work with no Supabase or authentication environment variables. Existing hosted Supabase projects and migration history are not deleted by the account-free redesign. Historical auth code is not part of the supported public experience.

Do not commit secrets or real environment files. If maintaining historical database/auth development, use a separate local or explicitly authorized development project; never expose service-role keys or signing secrets to browser code. Do not enable hosted authentication merely to run the analyzer. Refer to [Database security](database-security.md) before changing database access.

## Release checks

1. Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`.
2. Run the Playwright suite (install Chromium with `pnpm exec playwright install chromium` first).
3. Verify the public homepage, simulation and reset at desktop and mobile widths.
4. Open the payment example, inspect change evidence, trace the field impact and generate a test plan. Preview and download a sanitized package.
5. Verify legacy account paths such as `/login` and `/signup` redirect to `/demo/analyze`.
6. Test a custom JSON/YAML upload, persistence on refresh and the supported export flow.
7. If a production release has a serious regression, use Netlify's previous successful deploy or revert the relevant Git commit; avoid force-pushing the production branch.

See [Netlify's Next.js guidance](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) and [environment-variable documentation](https://docs.netlify.com/build/environment-variables/overview/) for platform details.
