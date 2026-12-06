# Contributing

Use the local setup guide and a disposable development database. Keep civic data sourced; do not add invented official meetings, votes, or awards as sample content.

Before submitting a change:

```bash
npm run check
npm test
npm run build
```

See `docs/SETUP.md` for the dedicated test database. Include the behavior changed, relevant validation, and any migration or provider configuration needed. Keep credentials, private account data, raw private recordings, and local environment files out of commits.

Tests should verify important behavior and invariants, especially ownership, authorization, publication boundaries, and concurrent database writes. Document material limitations without claiming checks that were not performed.
