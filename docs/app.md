# Rocketry KB App Notes

Next.js 15 App Router + Xata Postgres. The SQL files under `db/migrations/`
are the schema source of truth.

## Product Flow

- `/`: choose one of the seeded demo users.
- `/kb`: read the articles visible to the selected user.
- `/access`: admin-only space access editor plus effective user article counts.

## Main Files

- `src/lib/kb.ts`: path-based permission engine and KB queries.
- `src/app/actions.ts`: server actions for user selection and space access
  changes.
- `scripts/access-report.sh`: markdown access matrix used by PR comments.
- `tests/kb-access-matrix.test.ts`: compares app permission checks to branch
  database rules.
- `tests/kb-report.test.ts`: branch data and access-report invariants.

## Local Commands

```bash
npm run dev
npm run typecheck
npm run build
npm test
```

`npm test` requires `DATABASE_URL` to point at a migrated Xata database with
demo data. For PR CI, that data comes from the inherited PR branch, not from a
seed step.
