#!/usr/bin/env bash
# Create throwaway demo PR branches from a known baseline ref.
#
# Usage:
#   scripts/prepare-demo-branches.sh demo-baseline
#   scripts/prepare-demo-branches.sh demo-baseline --push
#   scripts/prepare-demo-branches.sh demo-baseline --push --n 3
#
# Environment:
#   DEMO_TAKES="003 004"        exact branch suffixes to create
#   DEMO_BRANCH_PREFIX=feat/demo
#   DEMO_BRANCH_COUNT=1         number of next branches to create
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASE_REF="demo-baseline"
BASE_REF_SET=0
PUSH=""
DEMO_BRANCH_PREFIX="${DEMO_BRANCH_PREFIX:-feat/demo}"
DEMO_BRANCH_COUNT="${DEMO_BRANCH_COUNT:-1}"
PATCH_FILE="$REPO_ROOT/examples/demo-access-check.patch"

usage() {
    echo "usage: scripts/prepare-demo-branches.sh [base-ref] [--push] [--n count]" >&2
}

while [ "$#" -gt 0 ]; do
    case "$1" in
        --push)
            PUSH="--push"
            ;;
        --n)
            shift
            if [ "$#" -eq 0 ]; then
                usage
                exit 2
            fi
            DEMO_BRANCH_COUNT="$1"
            ;;
        --n=*)
            DEMO_BRANCH_COUNT="${1#--n=}"
            ;;
        -h|--help)
            usage
            exit 0
            ;;
        -*)
            usage
            exit 2
            ;;
        *)
            if [ "$BASE_REF_SET" -eq 1 ]; then
                usage
                exit 2
            fi
            BASE_REF="$1"
            BASE_REF_SET=1
            ;;
    esac
    shift
done

if ! git -C "$REPO_ROOT" rev-parse --verify --quiet "$BASE_REF^{commit}" >/dev/null; then
    echo "error: base ref '$BASE_REF' does not exist" >&2
    exit 1
fi

if [ ! -f "$PATCH_FILE" ]; then
    echo "error: missing patch file: $PATCH_FILE" >&2
    exit 1
fi

if [ "$PUSH" = "--push" ]; then
    # Keep --force-with-lease accurate after remote branches have been deleted
    # between recording takes or after recreating the GitHub repository.
    git -C "$REPO_ROOT" fetch --prune origin
fi

TAKES=()
if [ -n "${DEMO_TAKES:-}" ]; then
    # Shellcheck intentionally not used here: split space-delimited suffixes.
    TAKES=($DEMO_TAKES)
else
    if ! [[ "$DEMO_BRANCH_COUNT" =~ ^[1-9][0-9]*$ ]]; then
        echo "error: --n must be a positive integer" >&2
        exit 2
    fi

    max_take=0
    prefix="${DEMO_BRANCH_PREFIX}-"
    while IFS= read -r ref; do
        ref="${ref#origin/}"
        if [[ "$ref" == "$prefix"* ]]; then
            suffix="${ref#$prefix}"
            if [[ "$suffix" =~ ^[0-9]+$ ]]; then
                value=$((10#$suffix))
                if [ "$value" -gt "$max_take" ]; then
                    max_take="$value"
                fi
            fi
        fi
    done < <(git -C "$REPO_ROOT" for-each-ref --format='%(refname:short)' refs/heads refs/remotes/origin)

    for ((i = 1; i <= DEMO_BRANCH_COUNT; i++)); do
        TAKES+=("$(printf "%03d" $((max_take + i)))")
    done
fi

WORK_ROOT="$(mktemp -d "${TMPDIR:-/tmp}/xata-demo-branches.XXXXXX")"
cleanup() {
    for branch_worktree in "$WORK_ROOT"/*; do
        [ -d "$branch_worktree" ] || continue
        git -C "$REPO_ROOT" worktree remove --force "$branch_worktree" >/dev/null 2>&1 || true
    done
    rm -rf "$WORK_ROOT"
}
trap cleanup EXIT

for take in "${TAKES[@]}"; do
    branch="${DEMO_BRANCH_PREFIX}-${take}"
    worktree="$WORK_ROOT/${branch//\//_}"

    echo "preparing $branch from $BASE_REF"
    git -C "$REPO_ROOT" worktree add --detach "$worktree" "$BASE_REF" >/dev/null
    git -C "$worktree" switch -C "$branch" >/dev/null
    git -C "$worktree" apply "$PATCH_FILE"
    git -C "$worktree" add tests/kb-report.test.ts
    git -C "$worktree" commit -m "Verify allowed and denied KB access" >/dev/null

    if [ "$PUSH" = "--push" ]; then
        git -C "$worktree" push --force-with-lease -u origin "$branch"
    fi

    git -C "$REPO_ROOT" worktree remove --force "$worktree" >/dev/null
    echo "ready: $branch"
done
