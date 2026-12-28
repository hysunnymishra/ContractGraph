<div align="center">

<img src="public/contractgraph-mark.svg" width="70" alt="ContractGraph logo" />

# ContractGraph

**Know what breaks before you ship.**

Compare OpenAPI versions, trace changed fields to the services that use them,<br>
and generate regression tests for the behavior those services expect.

[**Live product ↗**](https://contractgraph.netlify.app/) · [Try the payment example](https://contractgraph.netlify.app/demo/analyze?sample=payments) · [Analyze your own APIs](https://contractgraph.netlify.app/demo/analyze) · [Run locally](#run-locally)

![OpenAPI 3.0 and 3.1](https://img.shields.io/badge/OpenAPI-3.0%20%7C%203.1-3155CC?style=flat-square)
![JSON and YAML](https://img.shields.io/badge/Formats-JSON%20%7C%20YAML-334155?style=flat-square)
![Browser local](https://img.shields.io/badge/Analysis-In%20browser-087F68?style=flat-square)
![No account required](https://img.shields.io/badge/Access-No%20account%20required-176650?style=flat-square)

</div>

---

## What is ContractGraph?

ContractGraph is an account-free API change impact analyzer for developers, API owners and teams preparing a release. It answers three questions: **what changed, who might be affected, and what should we verify?** It compares two OpenAPI documents, uses explicitly registered dependencies to trace possible downstream effects, and creates offline regression checks with synthetic fixtures.

### Start here

| I want to… | Open |
| --- | --- |
| Understand the product in under a minute | [Landing page](https://contractgraph.netlify.app/) — click **Simulate API change** to follow the highlighted field dependency path. |
| See a complete, prepared analysis | [Payment example](https://contractgraph.netlify.app/demo/analyze?sample=payments) — opens the example comparison directly. |
| Compare my own contracts | [Analyzer](https://contractgraph.netlify.app/demo/analyze) — upload two OpenAPI JSON or YAML files. |
| Inspect the workspace | [Overview](https://contractgraph.netlify.app/demo), [Registry](https://contractgraph.netlify.app/demo/apis), [Graph](https://contractgraph.netlify.app/demo/dependencies), [Test plans](https://contractgraph.netlify.app/demo/tests). |

No sign-up, login, API key or database configuration is required to use the product.

## From a missing field to an affected workflow

A payments API still returns `200 OK`, but its new contract drops `payment_status`. The team preparing the release needs to know which consumers expect that field and what to test before shipping.

ContractGraph compares the two specifications and follows the dependencies you register. In the landing-page simulation, **Payment Service** consumes the field directly, **Checkout Workflow** uses that service, and **Refund Service** reads a different field, `id`. The preview shows selected field-matched paths, not every relationship in the complete fictional example. Click any node to inspect why it is or is not highlighted.

```mermaid
flowchart LR
    A["GET /payments/{id}"] -->|reads payment_status| B["Payment Service"]
    B -->|feeds| C["Checkout Workflow"]
    A -->|reads id| D["Refund Service"]
    classDef endpoint fill:#fff1f2,stroke:#e11d48,color:#881337
    classDef service fill:#eff6ff,stroke:#2563eb,color:#1e3a8a
    classDef workflow fill:#f0fdfa,stroke:#0d9488,color:#134e4a
    class A endpoint
    class B service
    class C workflow
    class D service
```

| What changed? | What can the team do? |
| --- | --- |
| The response lost an existing string | Inspect the old and new schemas, severity, rule and exact field location. |
| One service reads the field directly | Confirm whether its parser handles a missing value. |
| One workflow depends on that service | Verify receipt delivery with a response that omits the field. |

For removed fields, register the consumer against the original version. Confirm the workflow relationship separately if you know the service feeds it. Otherwise it remains inferred.

> **How to read impact** — Direct and indirect describe the dependency path. Confirmed and inferred describe the evidence behind a relationship. Neither proves a runtime failure. Without a matching registration, downstream impact remains unknown.

## Try it without an account

1. Open the [analyzer](https://contractgraph.netlify.app/demo/analyze) and choose **Try with sample APIs** to go straight to the prepared comparison, or upload original and updated specifications. Each file can be up to **5 MB**.
2. For your own files, choose **New API** or select an existing API identity to keep version history and registered dependencies. Check the names and versions, then choose **Compare specifications**. Open a finding to see the field, before-and-after values and suggested action.
3. In **Affected dependencies** (**Impact** on mobile), choose **Register a consumer**. Select a service, optionally connect a workflow, review the evidence and save.
4. Open **Regression tests**, generate a plan, confirm consumer expectations, and review the generated or manual cases. Use **Export preview** to inspect the ZIP package before downloading. Follow the included README to run the Vitest checks.

<details>
<summary><strong>Reproduce the payment example with two small YAML files</strong></summary>

Save the following blocks as separate files. Load version 1 as the original and version 2 as the update.

**payments-v1.yaml**

```yaml
openapi: 3.0.3
info: { title: Payments, version: "1.0.0" }
paths:
  /payments:
    get:
      responses:
        "200":
          description: Payment details
          content:
            application/json:
              schema:
                type: object
                required: [id, payment_status]
                properties:
                  id: { type: string }
                  payment_status: { type: string }
```

**payments-v2.yaml**

```yaml
openapi: 3.0.3
info: { title: Payments, version: "2.0.0" }
paths:
  /payments:
    get:
      responses:
        "200":
          description: Payment details
          content:
            application/json:
              schema:
                type: object
                required: [id]
                properties:
                  id: { type: string }
```

**Expected finding** — A breaking change on `GET /payments`. The response property `payment_status` was removed. This differs from returning the property with a value of `null`.

To reproduce the graph, register **Payment Reader** against the original field and connect **Receipt Delivery** as its workflow. The expected result is one direct and one indirect match.

</details>

## What the workspace includes

| Area | Capabilities |
| --- | --- |
| API registry | Import JSON or YAML, validate OpenAPI 3.0 or 3.1, inspect metadata and keep version history. |
| Contract comparison | Compare requests and responses, resolve local references and filter breaking, review-required and non-breaking changes. |
| Dependency graph | Connect endpoints, services and workflows. Map nested fields and array properties to specific contract versions. |
| Impact Explorer | Follow downstream paths, inspect evidence, filter by criticality and preview a proposed change. |
| Regression tests | Generate TypeScript and Vitest checks with synthetic fixtures. Review unsupported cases separately. |
| Reports and history | Reopen saved comparisons, export impact reports as JSON or Markdown and download a workspace backup. |

## Run locally

Use **Node.js 24** and **pnpm 11.29.1**. The browser-local workspace runs without Supabase credentials.

```bash
git clone https://github.com/hysunnymishra/ContractGraph.git
cd ContractGraph
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000/demo/analyze](http://localhost:3000/demo/analyze). To explore the landing page first, visit [localhost:3000](http://localhost:3000).

## Account-free product

ContractGraph is a browser-local tool: no sign-in, signup or cloud workspace is required. The public site directs visitors straight to analysis. Existing database migrations and historical authentication implementation are retained for development history but are not part of the public product experience; old account URLs redirect to the analyzer. The public repository contains code and fictional examples, not the data saved in individual users’ browser workspaces.

The live site and local analyzer do not require Supabase credentials. Browser data is local to the device and cannot be shared by signing into an account.


## Architecture

A Next.js App Router application written in TypeScript. A Web Worker handles parsing and comparison so the interface can remain responsive. The domain modules supply the same evidence to the comparison, graph and test views.

| Location | Responsibility |
| --- | --- |
| [src/app](src/app/) | Routes, layouts and application styles |
| [src/components](src/components/) | Shared controls and workspace navigation |
| [src/features](src/features/) | Analyzer, React Flow graph, impact views and test planning |
| [src/domain](src/domain/) | Contract rules, dependency traversal and regression generation |
| [src/data](src/data/) | IndexedDB, localStorage and fictional examples |
| [supabase](supabase/) | PostgreSQL migrations, access policies and database tests |

## Verification

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
pnpm check:database
pnpm build
```

For a local production preview, run `pnpm start` after `pnpm build`.

The database check uses an isolated PostgreSQL environment with test shims. For native Supabase, authorization and concurrency checks, follow the [local database testing guide](docs/local-supabase-testing.md).

## Privacy and limits

- **Storage** — The no-login analyzer processes specifications in your browser. Data is local to that browser profile and site. Avoid importing confidential contracts on shared profiles. Clearing site data removes saved work. Export a backup first. The app currently supports backup export only.
- **Coverage** — Complex schema composition can require manual review. Authentication requirements, callbacks, webhooks and response headers are outside the documented comparison scope.
- **Impact** — The graph relies on recorded dependencies. Live traffic monitoring and automatic discovery of consumers are outside the current workflow.
- **Test evidence** — Generated fixtures exercise selected contract expectations. Run the tests against sanitized consumer data before relying on them for a release. Review exports before sharing.

## Release history

See [CHANGELOG.md](CHANGELOG.md) for the account-free redesign and dependency-preview refinement. See [SECURITY.md](SECURITY.md) for disclosure and configuration guidance.

## Documentation

[Compatibility rules](docs/compatibility.md) · [Dependency analysis](docs/dependency-intelligence.md) · [Regression tests](docs/regression-test-intelligence.md) · [Database security](docs/database-security.md) · [Netlify deployment](docs/netlify-deployment.md)

---

<div align="center">

[**Compare two OpenAPI specifications ↗**](https://contractgraph.netlify.app/demo/analyze)

</div>
