# Demo walkthrough

Use your local disposable database and administrator account. Do not publish credentials, resident information, private recordings, or private Calendar data in a public demo.

## Three-minute review without paid integrations

1. Open `/` and explain the audience: residents, local businesses, and administrators.
2. Open `/transparency` to show public civic information and honest empty states.
3. Sign in at `/admin/login` with the local credentials you configured in `.env`.
4. Explore the dashboard, tools, learning courses, calendar, and administrator recording interface. Some sections may be empty until real records are published or sources respond.
5. Explain that empty government data is not replaced with invented meetings or votes.
6. Open `server/ai-usage.ts` beside its concurrency tests and the architecture diagram.

## Extended demo with configured integrations

- Configure Google OAuth and sign in as a resident.
- Configure an AI endpoint/key that supports the models named in the routes.
- Install FFmpeg, upload a recording you are allowed to use, and watch progress.
- Verify the transcript, explicitly publish, then generate a summary on demand.
- Ask a meeting-specific question and compare the response with the transcript.
- Connect a demo Google Calendar from the administrator portal and explicitly publish a non-sensitive event.

These are demonstration steps, not a claim that live providers were exercised in the validation report.

## Suggested recording outline

| Time | Show | Explain |
| --- | --- | --- |
| 0:00-0:25 | Landing page | Resident problem and product purpose |
| 0:25-1:05 | Responsive dashboard and tools | Frontend architecture and user workflows |
| 1:05-1:45 | Recording lifecycle | Transcript, interpretation, and publication boundaries |
| 1:45-2:20 | Budget implementation and tests | Concurrency and durable state |
| 2:20-2:45 | Architecture and CI | Deployment shape and verification |
| 2:45-3:00 | Roadmap | Honest tradeoffs and next improvements |

Screenshots in the README are captured from the local application. They are UI evidence, not production usage or performance evidence.
