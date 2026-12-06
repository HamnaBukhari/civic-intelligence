# Architecture

## System shape

The application is a TypeScript modular monolith: a React SPA, an Express API, PostgreSQL persistence, and external data/AI integrations. One HTTP server serves both the frontend and API. This fits a project whose features share identities, content, and administrative workflows without adding the operational cost of independent services.

```mermaid
flowchart TB
  subgraph Browser
    Pages[React pages + Wouter]
    Queries[TanStack Query + auth hooks]
    Voice[Audio worklets + streaming playback]
    Pages --> Queries
    Pages --> Voice
  end
  subgraph Application[One Express process]
    Middleware[Security headers / sessions / origin checks / body parsing]
    Routes[Feature routes + auth / admin guards]
    Services[Storage / AI budgets / meeting pipeline / integrations]
    Schedules[node-cron + process-local caches]
    Middleware --> Routes --> Services
    Schedules --> Services
  end
  Queries -->|JSON + signed session cookie| Middleware
  Voice -->|Audio uploads + SSE| Middleware
  Services --> PG[(PostgreSQL)]
  Services --> Temp[Temporary disk + FFmpeg]
  Services --> AI[AI text / transcription / speech API]
  Services --> Sources[Government feeds + APIs]
  Services --> Google[Google OAuth + Calendar]
```

## Boundaries and responsibilities

| Boundary | Code | Responsibility |
| --- | --- | --- |
| Browser UI | `client/src/pages`, `components`, `hooks` | Navigation, forms, queries, recording and playback, responsive layouts |
| Request handling | `server/index.ts`, `routes.ts` | Middleware, API registration, startup, frontend hosting, cron schedules |
| Identity | `google-auth.ts`, `auth-guards.ts` | OAuth identity, session lifecycle, administrator checks |
| Data access | `storage.ts`, chat `storage.ts` | Drizzle-backed persistence and account-specific access |
| Shared contract | `shared/schema.ts`, `shared/models/chat.ts` | Database tables, inferred types, Zod validation schemas |
| AI controls | `ai-usage.ts` | Atomic per-user/day/scope request and estimated-cost accounting |
| Media | `meeting-recorder.ts`, audio integration | Disk uploads, segmentation, transcription, summaries, voice responses |
| External data | `live-data.ts`, `county-scraper.ts`, `google-calendar.ts` | Government data collection, caching, selected Calendar publication |

Types are shared across the client and server, but this is not a generated OpenAPI or end-to-end RPC contract. Request validation remains explicit in the routes.

## Identity and trust boundaries

Sessions are signed cookies backed by PostgreSQL `user_sessions`. The production cookie is `httpOnly`, `sameSite=lax`, and `secure`. Google OAuth uses a state value, verifies email before email-based account linking, and regenerates a session on successful authentication. Administrator routes resolve the current account and check its role server-side.

Conversation ownership is part of the persistence query. A valid session alone is insufficient to access another account's conversation. Unowned legacy rows do not get silently assigned to a user. Tests exercise owner and cross-account operations through HTTP.

Origin and Fetch Metadata checks reject cross-site mutating browser requests. They are layered with session authentication; they are not a general bearer-token authentication system. The application trusts one proxy hop, so deployment must match that assumption.

## AI request path

```mermaid
sequenceDiagram
  participant B as Browser
  participant R as Protected route
  participant D as PostgreSQL
  participant A as AI provider
  B->>R: Request + session cookie
  R->>R: Validate identity, ownership, input
  R->>D: INSERT ... ON CONFLICT ... WHERE limits allow
  alt Budget rejected or unavailable
    D-->>R: No reservation / failure
    R-->>B: 429 limit or 503 unavailable
  else Budget reserved
    D-->>R: Updated request and estimated cost counters
    R->>A: Provider request
    A-->>R: Text chunks or structured output
    R-->>B: SSE chunks / JSON
  end
```

The unique key is `(user_id, usage_day, scope)`. PostgreSQL arbitrates simultaneous requests; a process-local counter would lose state after restart and differ across replicas. Reservations use configured conservative estimates, are not reconciled against provider invoices, and may remain consumed when a provider call fails. This provides predictable bounding at the cost of occasionally counting failed attempts.

## Transcript-first meeting lifecycle

```mermaid
stateDiagram-v2
  [*] --> Processing: Admin upload
  Processing --> Ready: Transcription succeeds
  Processing --> Failed: Preparation or transcription error
  Ready --> Published: Admin explicitly publishes
  Ready --> Ready: On-demand summary cached
  Published --> Published: On-demand summary cached
  Published --> Ready: Admin unpublishes
```

Publication is a boolean separate from processing `status`; the diagram shows conceptual states. Published records must also be ready before resident access.

1. Multipart uploads go to temporary disk. Chunk upload sessions and active work are tracked in-process.
2. FFmpeg extracts 16 kHz mono WAV segments of 600 seconds, limiting per-request transcription input without loading the entire source video into memory.
3. Segments are transcribed in order. Progress and errors are persisted on the meeting record.
4. A successful pipeline stores a transcript; it does not automatically publish or summarize it.
5. Authorized summary requests cache validated notes. For transcripts over 100,000 characters, ordered 80,000-character segments are condensed before final summary generation.
6. Playback can read a transcript or summary. Voice Q&A uses meeting context and streamed speech responses.
7. Temporary files are removed in cleanup paths. A crash can still leave work incomplete; processing is not a durable job queue.

Transcripts are machine-produced source records in this application; they are not certified official minutes. Summaries and answers remain AI-generated interpretations and require source verification.

## Data model

This diagram is a selected relationship view, not the complete schema. Session rows are managed by `connect-pg-simple` separately from the shared Drizzle schema.

```mermaid
erDiagram
  USERS ||--o{ CONVERSATIONS : owns
  CONVERSATIONS ||--o{ MESSAGES : contains
  USERS ||--o{ AI_USAGE_DAILY : consumes
  USERS ||--o{ POLL_VOTES : casts
  POLLS ||--o{ POLL_VOTES : receives
  USERS ||--o{ FEED_POSTS : authors
  FEED_POSTS ||--o{ FEED_COMMENTS : contains
  FEED_POSTS ||--o{ FEED_REACTIONS : receives
  USERS ||--o{ RECORDED_MEETINGS : creates
  CIVIC_EVENTS ||--o| CALENDAR_SYNCED_EVENTS : links
  COURSES ||--o{ COURSE_LESSONS : contains
  USERS ||--o{ LESSON_PROGRESS : completes
  COURSE_LESSONS ||--o{ LESSON_PROGRESS : tracks
  USERS ||--o{ COURSE_CERTIFICATES : earns
  COURSES ||--o{ COURSE_CERTIFICATES : awards
```

Other domain tables cover decisions, resources, spending, business guides, voting records, research queries, public comments, job-prep profiles, and interview sessions. Uniqueness constraints protect one vote per user/poll and one AI usage bucket per user/day/scope. See the schema for actual foreign keys and deletion behavior.

## Data freshness and provenance

Granicus supplies meeting feed data; USAspending supplies spending/award data; SAM.gov opportunities require a key; Calendar events require explicit admin publication. Caches reduce repeated network calls and are local to one process. Empty/error results must not be interpreted as proof that no government activity exists. Some static reference/learning content is seeded locally. The dashboard also includes hardcoded trending-topic labels/counts; those are UI placeholders, not measured activity. Per-item provenance and freshness are not uniform across every domain and remain an improvement area.

## Deployment and scaling tradeoffs

- **Simple deployment:** one server, one database, and one static frontend build.
- **Durable shared state:** user sessions, records, conversation ownership, AI usage accounting.
- **Process-local state:** cron schedules, external API caches, chunk upload sessions, active recording jobs, summary deduplication.
- **Before horizontal scaling:** introduce durable job dispatch and distributed scheduling, object storage, retryable jobs, upload expiration, shared cache where needed, and idempotent processing.
- **Before a hardened public release:** review legacy startup DDL/seed deletion, encrypt stored Calendar tokens, configure email delivery, evaluate upload abuse and operational timeouts, validate source provenance, and test recovery against the actual hosting/database service.

These are documented limits of the current implementation, not claims that the system is already a distributed production platform.
