# Engineering case study

## Civic information as a product problem

The project brings fragmented local government information into a single workflow: find relevant activity, read an understandable explanation, inspect the underlying record, and take part through comments or polls. Administrators manage publication rather than sending every imported or AI-generated artifact directly to residents.

Portfolio emphasis: full-stack TypeScript development, applied AI workflows, relational data integrity, authentication and authorization, and operational reasoning. This case study describes the code in this repository; it does not establish adoption, business impact, sole authorship, or production reliability metrics.

## 1. Preserving the source in an AI-assisted workflow

**Problem:** A summary can omit a decision, misstate a name, or truncate a long meeting. Automatically treating it as the primary record would make review difficult.

**Design:** Recording processing stops after ordered transcription. Publication is explicit. Summaries are separate, on-demand artifacts, and structured notes are checked with Zod. Large transcripts are condensed in segments before final synthesis.

**Engineering evidence:** [Meeting pipeline](../server/meeting-recorder.ts), [meeting notes UI](../client/src/pages/meeting-notes.tsx), [record schema](../shared/schema.ts).

**Tradeoff:** Chunked transcription and staged summarization support longer source material but add provider calls and can lose detail. The transcript remains available for comparison; there is no claim of guaranteed factual accuracy.

## 2. Enforcing AI budgets during concurrent requests

**Problem:** A check-then-increment counter can admit more requests than intended when calls arrive simultaneously. An in-memory counter also resets on restart.

**Design:** A unique daily usage bucket and conditional PostgreSQL upsert reserve a request and its estimated cost together. A database failure returns an unavailable response instead of bypassing spending control.

**Engineering evidence:** [Budget implementation](../server/ai-usage.ts), [concurrent request and cost-ceiling tests](../server/ai-usage.integration.test.ts).

**Tradeoff:** Costs are conservative configuration estimates. Failed upstream calls may still use budget. Exact accounting and billing reconciliation need separate work.

## 3. Keeping account data private across API operations

**Problem:** Authentication does not by itself prevent a user from submitting someone else's conversation identifier.

**Design:** Conversation reads, writes, deletion, and message insertion resolve the owner. Invalid ownership returns an unavailable resource; legacy unowned records fail closed. Route-level validation, authentication guards, and storage checks provide separate enforcement points.

**Engineering evidence:** [Chat storage](../server/replit_integrations/chat/storage.ts), [routes](../server/replit_integrations/chat/routes.ts), [two-account HTTP tests](../server/replit_integrations/chat/integration.test.ts), [ownership regression tests](../server/replit_integrations/chat/ownership.test.ts).

**Tradeoff:** Existing unowned conversations cannot be recovered by automatically assigning them. A real migration needs an auditable ownership decision.

## 4. Building a usable interface across screen sizes

**Problem:** Residents may access civic information from a phone, while administrators benefit from a larger layout.

**Design:** React pages combine reusable Radix/shadcn components, query caching, mobile bottom navigation, and a desktop sidebar. Forms and administrative views share the same application and identity layer.

**Engineering evidence:** [Navigation](../client/src/components/bottom-nav.tsx), [desktop sidebar](../client/src/components/desktop-sidebar.tsx), [application routes](../client/src/App.tsx), [query client](../client/src/lib/queryClient.ts).

**Tradeoff:** Responsive layout is implemented, but formal accessibility evaluation and a browser E2E regression suite remain future work.

## 5. Making engineering claims reviewable

The portfolio preparation adds a portable local setup, a dedicated PostgreSQL test fixture path, automated GitHub checks, architecture documentation, and a recorded validation report. Public content is a clean source snapshot rather than a copy of private project notes or historical credentials.

[CI workflow](../.github/workflows/ci.yml) runs type checking, the test suite, and the production build against a disposable PostgreSQL service. Tests mock AI responses while exercising database behavior that matters for authorization and concurrency. The [validation report](VALIDATION.md) states exactly what was run and what was not verified.

## How to present this in an interview

1. Explain the resident/admin problem and open the responsive interface.
2. Show the architecture and explain why a modular monolith fits this stage.
3. Trace one protected request through session, ownership checks, budget reservation, and streaming output.
4. Open the atomic upsert and its concurrent tests; explain why the database owns the invariant.
5. Explain the meeting processing lifecycle and why transcript/publication/summary are distinct concepts.
6. Discuss the next scaling changes: durable jobs, object storage, scheduled-work coordination, and token encryption.

## Resume and portfolio copy

Adapt these statements to your actual contribution before using them as personal authorship claims:

- Full-stack civic intelligence platform using React, TypeScript, Express, PostgreSQL, and Drizzle, combining government-data discovery with AI-assisted resident and administrator workflows.
- Transcript-first meeting processing with FFmpeg segmentation, ordered transcription, on-demand structured summaries, progress tracking, and explicit publication controls.
- Security and reliability features including account-scoped conversation access, PostgreSQL-backed AI request/cost quotas, CSRF checks, session authentication, and real-database integration tests.

No user counts, performance gains, revenue figures, or production SLA claims are included because this repository does not establish those results.

## Next engineering milestones

| Priority | Change | Why it matters |
| --- | --- | --- |
| 1 | Durable recording queue and object storage | Recover long work after process restarts and support more than one instance |
| 2 | Explicit migration/seed release process | Remove schema mutation and destructive refresh behavior from normal startup |
| 3 | Calendar token encryption and managed key lifecycle | Reduce exposure of stored third-party credentials |
| 4 | Source freshness/provenance coverage and AI evaluations | Make civic answers easier to verify and regressions easier to measure |
| 5 | Browser E2E, accessibility review, and representative load tests | Establish experience and capacity evidence beyond API tests |
| 6 | Configured mail transport and operational alerting | Complete account-recovery and incident workflows |
