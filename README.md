# Rocketry KB: Xata branch-per-PR demo

Rocketry KB is a small knowledge-base manager built to demonstrate why a
database branch per pull request is valuable.

The product itself is intentionally ordinary:

- choose a demo user instead of logging in;
- read only the knowledge-base articles that user can access;
- let an admin change group access for Public, Internal, and Leadership
  spaces;
- switch users to see those database-driven permissions take effect.

The Xata story lives around the app: every PR gets a database branch copied
from `main`, the KB access suite runs against the inherited branch data, and
the PR reports each user's groups and how many articles they can access. PR CI
does not seed fixtures.

## Demo Users

Seed data creates four users:

| User | Role in the demo |
| --- | --- |
| `alex@rocketry.test` | Admin: full KB access and manages space access |
| `morgan@rocketry.test` | Leadership persona: starts with no article access |
| `casey@rocketry.test` | Content persona: starts with no article access |
| `taylor@rocketry.test` | Team persona: starts with no article access |

## App Routes

| Route | Purpose |
| --- | --- |
| `/` | Select a demo user |
| `/kb` | Knowledge-base workspace for the selected user |
| `/access` | Admin-only space access editor and effective user article counts |

## Setup

Create or choose a Xata project, then point `DATABASE_URL` at its `main`
branch.

```bash
cp .env.example .env
# fill in DATABASE_URL, XATA_API_KEY, XATA_ORG_ID, XATA_PROJECT_ID
```

Apply the rebuild migration and seed the KB dataset:

```bash
scripts/setup-main.sh
```

Optional: add production-shaped KB data so branch creation is visibly useful:

```bash
scripts/generate-bulk-data.sh
```

Run the app:

```bash
npm install
npm run dev
```

Run the test suite against whichever Xata database branch `DATABASE_URL`
points to:

```bash
npm test
```

## PR Branch Demo

Before recording a fresh take, reset the main demo database:

```bash
scripts/setup-main.sh
```

The GitHub workflow uses the Xata branch named after the pull request branch,
applies only migrations added by the PR, then runs:

- `tests/kb-access-matrix.test.ts`: compares app permission checks to the
  current database rules on the PR branch;
- `tests/kb-report.test.ts`: checks branch data is present, edit grants imply
  read grants, and the effective-access report can be built.

The important artifact is the PR check/comment: it proves the proposed change
against the database branch for that PR, using data copied from `main` without
touching `main`.

See `docs/recording-reset.md` for the repeatable recording flow and
`demo-pr-change.md` for a small copy/paste PR change.

## Notes

`db/migrations/0003_rebuild_knowledge_base.sql` intentionally replaces the old
RBAC demo schema. Run it on a fresh Xata project, or on the previous demo
database only if you are ready to discard the old app data.
