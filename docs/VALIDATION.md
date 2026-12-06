# Validation report

Recorded on **December 6, 2026** during portfolio preparation.

## Executed checks

| Check | Result | Scope |
| --- | --- | --- |
| Dependency install | Passed | `npm ci` with the committed lockfile after replacing Replit-only download URLs with public registry URLs |
| TypeScript | Passed | `npm run check`; application sources, with test files excluded by the existing tsconfig |
| Automated tests | Passed: **27 tests, 0 failures, 0 skipped** | `npm test` on Windows with Node 24.15 and a dedicated PostgreSQL 16 Docker test server |
| Production build | Passed | Vite frontend and esbuild server bundle |
| Health/readiness | Passed | HTTP 200 JSON from `/healthz` and `/readyz` against the running local application |
| Production startup | Passed | Portable launcher serving built frontend, health, readiness, and admin-login HTML on a temporary local port |
| Session authentication | Passed | Local admin login, authenticated `/api/auth/me`, and logout |
| API fallback | Passed | Unknown API path returns JSON 404 |
| UI review | Completed | Local landing page, admin sign-in, meeting recorder, and learning pages; three screenshots saved |

The first local test run exposed a Unix-only expected path in the static fallback test. That expectation was made platform-aware before the passing rerun. The dedicated test-server fixture creates and drops a unique database per fixture; it does not write test records into the application database.

## Test coverage by behavior

- Concurrent AI request limits and estimated-cost ceilings using real PostgreSQL.
- Budget state across consumer re-creation and positive budget configuration.
- Real sessions plus Drizzle-backed conversation isolation between two synthetic users.
- Owner and non-owner conversation CRUD/message behavior and stopping before AI when quota is denied.
- Authentication and administrator role guards.
- Health/readiness JSON, including database failure response behavior.
- Same-origin and cross-site mutation behavior, including forwarded HTTPS.
- Security headers, sanitized server errors, and JSON API fallback versus SPA fallback.
- Poll option validation and rejecting votes on closed polls.

## Build observations

The successful build reports a large frontend JavaScript chunk (about 1.35 MB before gzip), stale Browserslist metadata, and a PostCSS plugin warning. These do not stop this build. Route-level code splitting, asset optimization, and toolchain cleanup remain useful follow-up work; no performance score is claimed.

## CI

`.github/workflows/ci.yml` runs installation, type checks, all tests, and the production build on Node 22 / Ubuntu with an isolated PostgreSQL 16 service. The README badge links to the actual hosted workflow status. Local Windows results and hosted CI are separate evidence.

## Not exercised in this session

- Paid/live AI completions, transcription, or speech generation.
- Live Google OAuth or Calendar consent and publication.
- Real recording uploads or FFmpeg end-to-end processing.
- Production deployment, real resident accounts, production backup restoration, or point-in-time recovery.
- Formal accessibility audit, browser E2E automation, representative load testing, or provider billing reconciliation.

The historical recovery rehearsal script is included for context but was not run as part of this source-snapshot validation. No claim of measured adoption, revenue, uptime, AI factual accuracy, or comprehensive security certification is made.
