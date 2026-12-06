# Operations and deployment notes

## Runtime

The production build creates `dist/public` and `dist/index.cjs`. Install runtime dependencies and FFmpeg if recordings are enabled. Run behind HTTPS with the expected trusted reverse proxy. The application trusts one proxy hop and enables secure session cookies in production.

Health probes:

```text
GET /healthz -> 200 {"status":"ok"}
GET /readyz  -> 200 {"status":"ready"} or 503 {"status":"not_ready"}
```

Liveness does not prove that an AI provider, source feed, Calendar, or media-processing path is working. Readiness checks PostgreSQL only.

## State and recovery

PostgreSQL stores identities, sessions, civic content, learning progress, conversations, and AI usage budgets. Back up that database independently of application code. Restoring a Git revision does not restore data.

Recording source files are temporary local files, not a durable archive. Active recording work, chunk-upload sessions, cron schedules, caches, and summary deduplication are process-local. Restarts can interrupt work; multiple instances need coordinated jobs and durable storage.

A versioned seed refresh can delete selected content tables at startup, and legacy helpers create some tables. Review and separate these paths before using this application against any important database. Production migrations should be explicit, reviewed, backed up, and backward compatible.

## Credentials and account lifecycle

- Configure unique `SESSION_SECRET` and `ADMIN_PASSWORD`; no default password is shipped.
- Calendar OAuth tokens are currently JSON in application metadata and need encryption/managed access for a hardened deployment.
- The mail transport is a placeholder; production password-reset emails are not delivered by the current implementation.
- Audit dependencies before a release and record the scope/date. A passing CI build is not a dependency-security certification.

## Recovery rehearsal

`scripts/sec01-recovery-rehearsal.ts` is retained from the original development workflow. It requires PostgreSQL CLI tools and an available parent Git revision. A fresh snapshot has no parent revision, so that source-rollback rehearsal is not part of the initial portfolio validation.

A meaningful deployment exercise should separately test restoring a database backup, selecting compatible application code, session behavior, user isolation, and public read endpoints. No production restore or hosting-provider point-in-time recovery is claimed here.
