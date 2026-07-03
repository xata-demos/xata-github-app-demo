#!/usr/bin/env bash
# One-time setup for the main Xata branch: apply all migrations, then seed the
# canonical demo dataset. Every PR branch created afterwards is an instant
# copy-on-write clone of this state.
#
# Usage: DATABASE_URL=<main branch connection string> scripts/setup-main.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

"$SCRIPT_DIR/migrate.sh"
"$SCRIPT_DIR/seed.sh"

echo "main branch is ready: schema migrated and demo data seeded"
