# Security and privacy

ContractGraph is a public-source, browser-local API analysis tool. Treat API specifications and exported reports as potentially confidential even if the underlying repository is public.

## Reporting a vulnerability

If you find a vulnerability, use [GitHub Security](https://github.com/hysunnymishra/ContractGraph/security) to contact the maintainer privately if private reporting is enabled. Otherwise, contact the repository owner privately to arrange disclosure. Do not open a public issue with credentials, exploit instructions, confidential contracts or other sensitive data. A sanitized, minimal reproduction and the affected version or commit are useful.

## Safe use and deployment

- Never commit real `.env` files, secret keys, database credentials, signing secrets or confidential OpenAPI specifications. Use fictional or sanitized fixtures.
- The public analyzer processes contracts locally and stores its workspace in the current browser profile. Do not mistake browser-local storage for encrypted storage, cloud backup or access control. Clear site data only after exporting anything you need.
- Review generated reports, fixtures and workspace backups before sharing them. They may contain content derived from your imported contracts.
- Legacy authentication and database migrations are preserved for development history; the public product has no account workflow. Keep database row-level security and private server credentials intact. Do not disable security policies to run the browser-local analyzer.
- A public repository and a local-processing architecture do not constitute an independent security audit. Review dependencies and deployment configuration before production use with sensitive material.

See [Database security](docs/database-security.md) and [Netlify deployment](docs/netlify-deployment.md).
