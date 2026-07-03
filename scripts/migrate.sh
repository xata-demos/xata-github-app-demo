#!/usr/bin/env bash
# Applies db/migrations/*.sql in filename order, skipping ones already applied.
# Tracking lives in a schema_migrations table on the target database, so this
# is safe to run repeatedly and safe to run on a fresh Xata branch: a branch
# created from main inherits main's schema_migrations rows, so only migrations
# added by the pull request itself get applied.
#
# Usage: scripts/migrate.sh   (reads DATABASE_URL from the environment or .env)
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MIGRATIONS_DIR="$REPO_ROOT/db/migrations"

# Use DATABASE_URL from the environment (CI sets it); otherwise load it from
# the repo-root .env for local runs. CI has no .env, so this is a no-op there.
if [ -z "${DATABASE_URL:-}" ] && [ -f "$REPO_ROOT/.env" ]; then
    set -a; . "$REPO_ROOT/.env"; set +a
fi

: "${DATABASE_URL:?Set DATABASE_URL in the environment or in .env}"

# Idempotent migrations intentionally use IF EXISTS / IF NOT EXISTS. On a fresh
# database, Postgres emits many harmless NOTICE lines; hide those by default so
# demo reset output stays readable. Set MIGRATION_NOTICES=1 to see them.
if [ "${MIGRATION_NOTICES:-0}" != "1" ]; then
    export PGOPTIONS="${PGOPTIONS:+$PGOPTIONS }-c client_min_messages=warning"
fi

PSQL=(psql "$DATABASE_URL" --set ON_ERROR_STOP=1 --quiet --no-psqlrc)

"${PSQL[@]}" -c "create table if not exists schema_migrations (
    filename   text primary key,
    applied_at timestamptz not null default now()
);"

applied=0
skipped=0
for file in "$MIGRATIONS_DIR"/*.sql; do
    name="$(basename "$file")"
    already="$("${PSQL[@]}" -tA -c "select 1 from schema_migrations where filename = '$name'")"
    if [ "$already" = "1" ]; then
        skipped=$((skipped + 1))
        if [ "${MIGRATION_VERBOSE:-0}" = "1" ]; then
            echo "skip  $name (already applied)"
        fi
        continue
    fi
    echo "apply $name"
    "${PSQL[@]}" --single-transaction \
        -f "$file" \
        -c "insert into schema_migrations (filename) values ('$name');"
    applied=$((applied + 1))
done

if [ "$applied" -eq 0 ]; then
    echo "schema already up to date ($skipped migration(s) checked)"
else
    echo "done: $applied migration(s) applied"
fi
