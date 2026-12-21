# Web app

The complete project setup, safety notes, tests, and Android instructions are in the [repository README](../../README.md).

## Local run

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. Local records are stored in `.data/health.db` and are not uploaded. Do not deploy this SQLite build publicly with personal records: authentication and durable per-user cloud storage are not connected.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

The GitHub Actions workflow runs the production browser checks after starting the built app.
