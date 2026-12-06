# Local setup

## Prerequisites

- Node.js 22.16 or newer; CI uses Node 22.
- npm and Git.
- Docker Desktop / Docker Compose, or PostgreSQL 16+.
- FFmpeg on PATH for audio/video meeting processing. Browsing and ordinary database features do not require FFmpeg.

## 1. Install and configure

```bash
npm ci
```

Copy `.env.example` to `.env`:

```bash
# macOS / Linux
cp .env.example .env
```

```powershell
# PowerShell
Copy-Item .env.example .env
```

Generate a strong random value for `SESSION_SECRET`:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set unique local passwords. `POSTGRES_PASSWORD` configures the Compose database; the password in `DATABASE_URL` must match it. Use a URL-encoded password in a connection URL if it contains reserved characters. An easy local choice is a long random hex value. `.env` is ignored by Git.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Required PostgreSQL connection |
| `POSTGRES_PASSWORD` | Password for the development Compose database |
| `SESSION_SECRET` | Required session signing secret |
| `ADMIN_PASSWORD` | Creates or updates the local admin password at startup; absent means no bootstrap |
| `PORT` | HTTP port; defaults to 5000 |
| `AI_INTEGRATIONS_OPENAI_API_KEY` | AI provider key; the example uses a non-secret placeholder for browsing |
| `AI_INTEGRATIONS_OPENAI_BASE_URL` | API endpoint; example points to an unavailable local port to prevent outbound AI calls |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google authentication and admin Calendar connection |
| `SAM_GOV_API_KEY` | Optional SAM.gov contract opportunity access |
| `TEST_DATABASE_URL` | Optional dedicated test PostgreSQL server with permission to create temporary databases |

The existing AI modules instantiate clients at import time. That is why the browsing configuration includes a placeholder key. AI actions will fail until both AI values are replaced with a working provider configuration. Existing routes name specific models; your provider/account must support those models and audio APIs.

## 2. Start PostgreSQL

```bash
docker compose up -d --wait db
docker compose ps
```

The database listens on `127.0.0.1:5438` and stores development data in a named volume. If that port is occupied, change the Compose port and `DATABASE_URL` together. Existing PostgreSQL users can skip Compose and set their own development URL.

```bash
npm run db:push
npm run dev
```

The startup and schema commands load `.env` on all supported operating systems. Development serves both API and frontend at http://localhost:5000. Restart after backend changes; frontend changes use Vite hot reload.

**Development data behavior:** `db:push` applies the current Drizzle schema. Startup also contains legacy table-creation helpers and versioned seed logic. A version change deletes/rebuilds selected civic tables. Use a disposable development database only; do not copy this schema/seed approach into a production release process.

## 3. Sign in

Open http://localhost:5000/admin/login. Use `admin@ovai.com` and the password you set in `ADMIN_PASSWORD`. It is a local administrator identity, not a published demo credential. To disable bootstrap, remove `ADMIN_PASSWORD`; existing accounts are not removed.

Residents sign in with Google; public password signup is intentionally disabled. For Google sign-in, create your own OAuth client and register:

```text
http://localhost:5000/api/auth/google/callback
http://localhost:5000/api/auth/google/calendar-callback
```

Calendar access is connected separately by an administrator and uses a read-only Calendar scope. Calendar events become civic events only after explicit publication.

## Running the tests

On Linux with `initdb` and `pg_ctl` available, fixtures can start their own temporary PostgreSQL cluster. An ordinary non-root user must run those commands.

For Windows or any machine using Docker:

```bash
docker compose --profile test up -d --wait test-db
```

Then set a process-scoped test URL:

```powershell
# PowerShell
$env:TEST_DATABASE_URL = 'postgresql://civic_test@127.0.0.1:5439/postgres'
npm test
```

```bash
# macOS / Linux
TEST_DATABASE_URL=postgresql://civic_test@127.0.0.1:5439/postgres npm test
```

Each database-backed fixture creates a random database on this dedicated server and drops that database when finished. The test server uses local-only trust authentication and in-memory storage; it is for disposable tests only. Never set `TEST_DATABASE_URL` to a production server. AI clients are mocked in the relevant tests, so no provider charges are needed.

`npm test` also loads `.env`, which supplies `DATABASE_URL` and the import-time AI client settings. If running tests without an `.env`, set those environment variables as in the CI workflow.

```bash
npm run check
npm test
npm run build
```

## Production build

```bash
npm run build
npm start
```

`npm start` sets production mode. Use HTTPS through a trusted reverse proxy because session cookies are secure in production. FFmpeg and runtime dependencies must be installed on the server. Follow [operations guidance](OPERATIONS.md) before serving public traffic.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Database connection refused | Docker is running, database health is good, URL and published port match |
| Database authentication fails | `POSTGRES_PASSWORD` and URL password match; changing an env value does not reset a password in an existing volume |
| Missing relations | Run `npm run db:push` against the local development database |
| AI action fails in browsing mode | Expected until real provider credentials/endpoint are configured |
| Google button unavailable | Set both Google credentials and register the exact callback URL |
| Recording fails before transcription | Verify `ffmpeg -version` and writable temporary storage |
| Backend changes do not appear | Restart `npm run dev` |
| Test cannot find `initdb` | Use the dedicated Docker test server and `TEST_DATABASE_URL` |
| Port 5438 occupied | Use another local port in Compose and `DATABASE_URL`; stop an older local project database only if it is yours |

Stop the app with Ctrl+C and stop databases with `docker compose --profile test stop`. Volumes persist unless explicitly removed.
