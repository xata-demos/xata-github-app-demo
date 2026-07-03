#!/usr/bin/env bash
# Inflates the database with production-shaped KB data (extra users and
# articles) so that branching it means something: a Xata branch of the result
# is instant, while copying it any other way is not.
#
# Run once against the main branch after scripts/setup-main.sh. Re-runnable:
# it replaces previous bulk data. Never touches the canonical fixtures.
#
# Usage: DATABASE_URL=postgres://...main... scripts/generate-bulk-data.sh
#        SCALE=4 DATABASE_URL=... scripts/generate-bulk-data.sh   (about 2 GB)
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL to the main branch connection string}"
SCALE="${SCALE:-1}"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "generating bulk data at scale=$SCALE (scale=1 is roughly half a GB)..."
start=$(date +%s)

psql "$DATABASE_URL" --set ON_ERROR_STOP=1 --no-psqlrc \
    -v scale="$SCALE" \
    -f "$REPO_ROOT/db/seed/bulk-data.sql"

echo "done in $(( $(date +%s) - start ))s"
