# API guide

The application serves frontend and API from the same origin. Protected routes use the signed `connect.sid` session cookie. This is a guide to representative implemented routes, not a complete generated specification. Inspect route modules for exact request/response shapes.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/healthz` | Public | Process liveness |
| GET | `/readyz` | Public | PostgreSQL readiness; 503 on failure |
| GET | `/api/auth/providers` | Public | Whether Google sign-in is configured |
| POST | `/api/auth/login` | Admin password credentials | Creates a fresh server-side session |
| POST | `/api/auth/logout` | Session | Destroys current session |
| GET | `/api/auth/me` | Current session | Current user information |
| POST | `/api/auth/signup` | Disabled | Returns 403; residents use Google |
| GET | `/api/conversations` | Signed-in user | Owner-scoped list |
| POST | `/api/conversations` | Signed-in user | Creates owned conversation |
| GET/PATCH/DELETE | `/api/conversations/:id` | Owner | Read/update/delete conversation |
| POST | `/api/conversations/:id/messages` | Owner + AI quota | Stream response and persist chat |
| GET | `/api/recorded-meetings` | Signed-in user | Search/list published ready records |
| GET | `/api/recorded-meetings/:id` | Signed-in user | Published record including transcript |
| POST | `/api/recorded-meetings/:id/summary` | Signed-in user + AI quota | Generate or return cached summary |
| POST | `/api/recorded-meetings/:id/listen` | Signed-in user + AI quota | Stream transcript/summary speech |
| POST | `/api/recorded-meetings/:id/ask` | Signed-in user + AI quota | Meeting-specific voice question |
| POST | `/api/admin/recorded-meetings` | Admin | Upload meeting media |
| GET | `/api/admin/recorded-meetings` | Admin | Inspect processing and publication |
| PATCH | `/api/admin/recorded-meetings/:id` | Admin | Update title/date/publication |
| GET | `/api/polls` | Signed-in user | Polls and results |
| POST | `/api/polls/:id/vote` | Signed-in user | Submit option index |
| GET | `/api/admin/calendar/connect` | Admin | Start Calendar OAuth flow |
| POST | `/api/admin/calendar/publish` | Admin | Explicitly publish a Calendar event |
| GET | `/api/federal-spending` | Public | Government spending integration |
| GET | `/api/scraped-meetings` | Public | Meeting feed integration |

## Response conventions

- `401`: authentication required.
- `403`: insufficient role or rejected browser origin; also disabled public password signup.
- `404`: missing/unavailable resource or unknown API path.
- `409`: conflicting state such as a duplicate vote or closed poll.
- `429`: AI request or estimated-cost limit reached.
- `503`: unavailable dependency/control such as database readiness or budget reservation.

Unknown `/api` paths return JSON rather than the SPA HTML fallback. Browser mutation requests must satisfy same-origin/Fetch Metadata checks. Do not place provider keys in frontend code.

## Streaming

Chat uses `text/event-stream` with JSON `data:` frames. Content frames carry incremental text; a completion frame signals the end. Audio paths have their own event payloads used by the client audio hooks. Error handling must account for headers already sent once a stream has started.
