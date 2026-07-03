#!/usr/bin/env bash
# Re-initialize a freshly recreated demo repo from the current main commit.
#
# This is intentionally a demo reset script. Push main first, then run this to
# tag/push demo-baseline, reset the connected Xata main database, and stop
# before creating any PR demo branches.
#
# Usage:
#   scripts/init-demo-baseline.sh
#
# Environment:
#   DEMO_BRANCHES=1       also recreate feat/demo-* branches
#   DEMO_BRANCH_COUNT=1   branch count when DEMO_BRANCHES=1
#   DEMO_DATABASE=0       skip scripts/setup-main.sh
#   DEMO_PUSH_MAIN=1      also push main from this script
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASELINE_TAG="${BASELINE_TAG:-demo-baseline}"
CURRENT_BRANCH="$(git -C "$REPO_ROOT" branch --show-current)"

if [ "$CURRENT_BRANCH" != "main" ]; then
    echo "error: switch to main before initializing the demo baseline" >&2
    exit 1
fi

if ! git -C "$REPO_ROOT" diff --quiet || ! git -C "$REPO_ROOT" diff --cached --quiet; then
    echo "error: commit or stash local changes before initializing the demo baseline" >&2
    exit 1
fi

baseline_commit="$(git -C "$REPO_ROOT" rev-parse HEAD)"

echo "refreshing origin"
git -C "$REPO_ROOT" fetch --prune origin

echo "baseline commit: $baseline_commit"
echo "tagging $BASELINE_TAG"
git -C "$REPO_ROOT" tag -f "$BASELINE_TAG" "$baseline_commit"

if [ "${DEMO_PUSH_MAIN:-0}" = "1" ]; then
    echo "pushing main"
    git -C "$REPO_ROOT" push -u origin main
else
    origin_main="$(git -C "$REPO_ROOT" rev-parse --verify --quiet origin/main || true)"
    if [ "$origin_main" != "$baseline_commit" ]; then
        echo "error: origin/main is not at the baseline commit" >&2
        echo "run: git push origin main" >&2
        exit 1
    fi
fi

echo "pushing $BASELINE_TAG"
git -C "$REPO_ROOT" push --force origin "$BASELINE_TAG"

if [ "${DEMO_DATABASE:-1}" != "0" ]; then
    echo "resetting Xata main database"
    "$REPO_ROOT/scripts/setup-main.sh"
fi

if [ "${DEMO_BRANCHES:-0}" = "1" ]; then
    echo "recreating demo PR branches"
    "$REPO_ROOT/scripts/prepare-demo-branches.sh" "$BASELINE_TAG" --push
fi

echo "demo baseline initialized at $baseline_commit"
