#!/usr/bin/env bash
# Thin wrapper around the Xata REST API for CI. Creates, resolves, and deletes
# database branches so the GitHub Actions workflow stays readable. Uses the
# API directly (instead of the xata CLI) because CI only needs three calls and
# the create response already includes the branch connection string.
#
# Required env:
#   XATA_API_KEY      API key with access to the project
#   XATA_ORG_ID       organization id (from the Xata console URL or xata org list)
#   XATA_PROJECT_ID   project id
#
# Usage:
#   scripts/xata-branch.sh create <branch-name>   -> prints connection string
#   scripts/xata-branch.sh url    <branch-name>   -> prints connection string
#   scripts/xata-branch.sh exists <branch-name>   -> exit 0 if it exists, 1 if not
#   scripts/xata-branch.sh delete <branch-name>   -> no-op if it does not exist
set -euo pipefail

# Load XATA_* from the repo-root .env for local runs when they aren't already
# in the environment. CI passes them as secrets and has no .env (no-op there).
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -z "${XATA_API_KEY:-}" ] && [ -f "$SCRIPT_DIR/../.env" ]; then
    set -a; . "$SCRIPT_DIR/../.env"; set +a
fi

: "${XATA_API_KEY:?Set XATA_API_KEY}"
: "${XATA_ORG_ID:?Set XATA_ORG_ID}"
: "${XATA_PROJECT_ID:?Set XATA_PROJECT_ID}"

API_BASE="https://api.xata.tech/organizations/${XATA_ORG_ID}/projects/${XATA_PROJECT_ID}"

api() {
    local method="$1" path="$2" body="${3:-}"
    if [ -n "$body" ]; then
        curl -fsS -X "$method" "$API_BASE$path" \
            -H "Authorization: Bearer $XATA_API_KEY" \
            -H "Content-Type: application/json" \
            -d "$body"
    else
        curl -fsS -X "$method" "$API_BASE$path" \
            -H "Authorization: Bearer $XATA_API_KEY"
    fi
}

# Branch listings may arrive as a bare array or wrapped in a "branches" key
# depending on API version, handle both.
branch_id_by_name() {
    local name="$1"
    api GET "/branches" |
        jq -r --arg n "$name" '(.branches // .) | .[] | select(.name == $n) | .id' |
        head -n1
}

connection_string_from() {
    jq -r '.connectionString // .branch.connectionString // empty'
}

ensure_sslmode() {
    local url="$1"
    if [[ "$url" != *sslmode=* ]]; then
        if [[ "$url" == *\?* ]]; then url="${url}&sslmode=require"; else url="${url}?sslmode=require"; fi
    fi
    printf '%s\n' "$url"
}

cmd="${1:?Usage: xata-branch.sh <create|url|delete> <branch-name>}"
name="${2:?Missing branch name}"

case "$cmd" in
    create)
        existing_id="$(branch_id_by_name "$name")"
        if [ -n "$existing_id" ]; then
            # Already there: the Xata GitHub App creates the branch the moment
            # the PR opens, and re-pushed PRs reuse their branch. Same path.
            conn="$(api GET "/branches/$existing_id" | connection_string_from)"
        else
            main_id="$(branch_id_by_name main)"
            if [ -z "$main_id" ]; then
                echo "error: could not find a branch named 'main' in the Xata project" >&2
                exit 1
            fi
            # description must match ^[a-zA-Z0-9]+[a-zA-Z0-9- ]*$ (max 50)
            payload="$(jq -n --arg name "$name" --arg parent "$main_id" \
                '{name: $name, mode: "inherit", parentID: $parent, description: "Automatic PR branch"}')"
            conn="$(api POST "/branches" "$payload" | connection_string_from)" || true
            if [ -z "$conn" ]; then
                # Lost a creation race (usually to the GitHub App): reuse its branch.
                existing_id="$(branch_id_by_name "$name")"
                if [ -n "$existing_id" ]; then
                    conn="$(api GET "/branches/$existing_id" | connection_string_from)"
                fi
            fi
        fi
        if [ -z "$conn" ]; then
            echo "error: branch API response did not include a connection string" >&2
            echo "hint: fetch it manually with: xata branch url --branch $name" >&2
            exit 1
        fi
        ensure_sslmode "$conn"
        ;;
    url)
        id="$(branch_id_by_name "$name")"
        if [ -z "$id" ]; then
            echo "error: no branch named '$name'" >&2
            exit 1
        fi
        conn="$(api GET "/branches/$id" | connection_string_from)"
        if [ -z "$conn" ]; then
            echo "error: branch API response did not include a connection string" >&2
            exit 1
        fi
        ensure_sslmode "$conn"
        ;;
    exists)
        [ -n "$(branch_id_by_name "$name")" ]
        ;;
    delete)
        id="$(branch_id_by_name "$name")"
        if [ -z "$id" ]; then
            echo "branch '$name' does not exist, nothing to delete"
            exit 0
        fi
        if api DELETE "/branches/$id" > /dev/null 2>&1; then
            echo "deleted branch '$name' ($id)"
        else
            # Lost a deletion race (usually to the GitHub App): already gone.
            echo "branch '$name' was already deleted"
        fi
        ;;
    *)
        echo "Unknown command: $cmd" >&2
        exit 1
        ;;
esac
