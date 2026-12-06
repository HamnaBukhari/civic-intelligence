# Civic Intelligence

### Government information people can understand and act on.

[![CI](https://github.com/HamnaBukhari/civic-intelligence/actions/workflows/ci.yml/badge.svg)](https://github.com/HamnaBukhari/civic-intelligence/actions/workflows/ci.yml)

A full-stack civic platform for Gadsden County, Florida, bringing meeting records, public decisions, community participation, business resources, and AI assistance into one responsive application. The product UI is branded **GadsdenOne AI**.

**React ? TypeScript ? Express ? PostgreSQL ? Drizzle ? OpenAI ? FFmpeg**

[Architecture](docs/ARCHITECTURE.md) ? [Engineering case study](docs/CASE_STUDY.md) ? [Local setup](docs/SETUP.md) ? [Demo walkthrough](docs/DEMO.md) ? [API guide](docs/API.md) ? [Validation](docs/VALIDATION.md)

![Civic Intelligence landing page](docs/images/landing-desktop.png)

## The problem

Local government information is spread across meeting portals, calendars, PDFs, and spending databases. Residents need understandable answers and a way to participate; administrators need a controlled workflow for publishing information. This project connects those needs in one application while keeping original meeting transcripts separate from AI interpretation.

## What the application does

| Experience | Implemented behavior |
| --- | --- |
| Civic information | Meeting and decision views, spending charts, resource discovery, voting records, and a civic calendar |
| AI assistance | Streamed research responses, public-comment and grant drafting, bid matching, and property-impact assistance |
| Meeting records | Admin uploads, FFmpeg audio segmentation, transcription, explicit publication, searchable records, and on-demand summaries |
| Community participation | Posts, comments, reactions, and polls with a database uniqueness constraint on user votes |
| Learning and career tools | Published courses, lesson quizzes, certificates, readiness plans, and mock interviews |
| Administration | Role-gated content management, user administration, recording processing, and explicit Google Calendar publication |

Provider-backed features require credentials. A fresh installation can have empty civic records; source failures are not replaced with invented meetings, votes, or awards.

## Interface gallery

| Learning experience | Administrator recording workflow |
| --- | --- |
| ![Learning courses](docs/images/learning-desktop.png) | ![Meeting recorder](docs/images/meeting-recorder.png) |

Captured from a local development instance with no resident data or published recordings. [Demo walkthrough ?](docs/DEMO.md)

## Engineering highlights

These are concrete places to evaluate the implementation:

- **AI request limits survive process restarts.** A PostgreSQL upsert checks both request and estimated-cost ceilings in the same write. Concurrency tests verify the boundary. [Implementation](server/ai-usage.ts) ? [Tests](server/ai-usage.integration.test.ts)
- **Conversation access is scoped to the signed-in account.** Reads, updates, deletes, and message creation check ownership. Legacy unowned conversations remain inaccessible. [Storage](server/replit_integrations/chat/storage.ts) ? [HTTP integration tests](server/replit_integrations/chat/integration.test.ts)
- **Meeting processing preserves the transcript.** Source uploads are written to disk and segmented into 10-minute WAV files. Summaries run on demand; long transcripts are condensed in ordered segments before notes generation. [Pipeline](server/meeting-recorder.ts)
- **Authentication and browser security have executable checks.** PostgreSQL session storage, administrator role checks, OAuth state, verified-email account linking, session regeneration, origin checks, and security headers are implemented. [Auth](server/google-auth.ts) ? [Guards](server/auth-guards.ts) ? [Security tests](server/security.integration.test.ts)
- **Operations are explicit.** Separate liveness/readiness endpoints, JSON API fallbacks, a reproducible PostgreSQL setup, CI, and documented deployment limitations make the project easier to evaluate. [Operations](docs/OPERATIONS.md)

## Architecture at a glance

```mermaid
flowchart LR
  U[Residents and administrators] --> UI[React + TypeScript]
  UI -->|JSON / session cookie / SSE| API[Express application]
  API --> DB[(PostgreSQL + Drizzle)]
  API --> AI[OpenAI-compatible API]
  API --> GOV[Granicus / USAspending / SAM.gov]
  API --> GOOGLE[Google OAuth + Calendar]
  API --> MEDIA[Disk uploads + FFmpeg]
  MEDIA --> AI
  JOBS[In-process scheduled refreshes] --> GOV
```

One Express process serves the API and frontend. Vite provides development middleware; the production build serves static assets. This keeps deployment simple, with explicit tradeoffs around background work, temporary storage, and horizontal scaling. See the [architecture and data model](docs/ARCHITECTURE.md).

## Run locally

Requires **Node.js 22.16+**, npm, and PostgreSQL 16+ or Docker. FFmpeg is needed for recording features.

```bash
git clone https://github.com/HamnaBukhari/civic-intelligence.git
cd civic-intelligence
npm ci
```

Copy `.env.example` to `.env`, then set `POSTGRES_PASSWORD`, the matching password in `DATABASE_URL`, `SESSION_SECRET`, and `ADMIN_PASSWORD` to your own values.

```bash
docker compose up -d --wait db
npm run db:push
npm run dev
```

Open **http://localhost:5000**. Administrator sign-in is at **/admin/login**, using `admin@ovai.com` and your `ADMIN_PASSWORD`. The example configuration allows browsing without paid AI access. To enable AI, replace both AI environment values with a valid key and endpoint. Google sign-in requires separate OAuth configuration.

The development database must be disposable: startup seeds learning/reference content and a version refresh can delete and rebuild selected civic tables. Never point a local evaluation at a production database.

[Full setup and troubleshooting ?](docs/SETUP.md)

## Verification

```bash
npm run check
# Start the isolated test database and configure TEST_DATABASE_URL first:
npm test
npm run build
```

The test suite includes account isolation, concurrent AI budgets, session-based HTTP behavior, health/readiness, CSRF, security headers, poll rules, and API fallback behavior. Tests use mocked AI clients and a real PostgreSQL server; they do not require paid AI calls. See [test setup](docs/SETUP.md#running-the-tests) and [recorded validation results](docs/VALIDATION.md).

## Explore the code

```text
client/src/           React pages, reusable UI, auth/query hooks
server/               Express routes, domain services, security, storage
server/replit_integrations/  AI chat, audio, image, and batch integration helpers
server/test-support/  HTTP fixtures and isolated PostgreSQL databases
shared/               Drizzle tables, validation schemas, shared types
migrations/           SQL migration history
script/               Cross-platform startup and production build
scripts/              Recovery rehearsal
.github/workflows/    Automated type checks, tests, and build
```

## Current limits and next steps

- Recording jobs, upload sessions, refresh schedules, caches, and in-flight deduplication live in one process. A durable queue and object storage are the next steps for multi-instance deployment.
- Google Calendar tokens are stored in application metadata; encryption and secret lifecycle management need additional work for a hardened deployment.
- Dashboard trending-topic labels/counts are currently static UI placeholders.
- The mailer is a development placeholder. Password-reset email delivery needs a configured transport.
- AI quotas use estimates, not provider invoices, and are not a substitute for provider-side spend limits.
- Next verification milestones: automated browser E2E coverage, formal accessibility evaluation, representative performance tests, and deployment recovery exercises.

## Project context

Portfolio repository maintained by [Hamna Bukhari](https://github.com/HamnaBukhari). This is a clean source snapshot of an existing Replit-origin application, prepared for technical review; the original private history, working notes, local credentials, and captured account data are excluded. Existing product branding is preserved. The engineering case study links design decisions to their implementations and tests.

Application code is provided under the [MIT license](LICENSE). Product names, logos, and third-party source content retain their respective owners' rights.
