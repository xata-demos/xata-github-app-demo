#!/usr/bin/env bash
# Resets the main demo database to the canonical dataset in db/seed/seed.sql.
# Destructive on purpose: it resets Rocketry KB users, articles, and grants.
# Use this before recording a fresh demo take; PR CI must not run it because
# the PR branch is supposed to inherit real data from main.
#
# Usage: scripts/seed.sh   (reads DATABASE_URL from the environment or .env)
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Use DATABASE_URL from the environment (CI sets it); otherwise load it from
# the repo-root .env for local runs. CI has no .env, so this is a no-op there.
if [ -z "${DATABASE_URL:-}" ] && [ -f "$REPO_ROOT/.env" ]; then
    set -a; . "$REPO_ROOT/.env"; set +a
fi

: "${DATABASE_URL:?Set DATABASE_URL in the environment or in .env}"

psql "$DATABASE_URL" --set ON_ERROR_STOP=1 --quiet --no-psqlrc \
    -f "$REPO_ROOT/db/seed/seed.sql"

echo "seeded canonical demo dataset"
