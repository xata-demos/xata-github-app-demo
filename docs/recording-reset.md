# Recording Reset

Use this before each recording take so the app, database, and PR branch flow
start from a known state.

## Reset Main Database

Point `DATABASE_URL` at the Xata `main` branch, then run:

```bash
scripts/setup-main.sh
```

This is destructive for the connected branch. It is intended for the demo
database only. PR CI must not run this command.

## Mark The Baseline Commit

For a freshly recreated GitHub repository or a full demo reset, run:

```bash
git push origin main
scripts/init-demo-baseline.sh
```

The explicit `git push origin main` puts the fresh repo on the demo commit.
The init script then tags the current `main` commit as `demo-baseline`, pushes
the tag, and resets the connected Xata `main` database.

Useful switches:

```bash
DEMO_DATABASE=0 scripts/init-demo-baseline.sh
DEMO_BRANCHES=1 scripts/init-demo-baseline.sh
DEMO_PUSH_MAIN=1 scripts/init-demo-baseline.sh
```

- `DEMO_DATABASE=0` skips the Xata main database reset.
- `DEMO_BRANCHES=1` also creates and pushes the next `feat/demo-*` branch.
- `DEMO_PUSH_MAIN=1` also runs `git push origin main` from the init script.

After committing the demo-ready app on `main`, tag that commit once:

```bash
git tag -f demo-baseline
git push -f origin demo-baseline
```

If you want to reset later, check out or reset back to this tag, reset the
main database, then recreate the demo branches.

## Prepare Feature Branches

The feature branches can be pushed before the video. Do not open the PR until
after you show the app and make the small database change.

```bash
scripts/prepare-demo-branches.sh demo-baseline --push
```

By default this creates and pushes one new branch with the next available
numeric suffix, such as:

- `feat/demo-001`

Each branch contains the small PR change from
`examples/demo-access-check.patch`. Branches are intentionally throwaway.

To create more than one new branch in a single run:

```bash
scripts/prepare-demo-branches.sh demo-baseline --push --n 5
```

To create exact branch suffixes instead of the next available numbers:

```bash
DEMO_TAKES="003 004" scripts/prepare-demo-branches.sh demo-baseline --push
```

During the video, open a PR from one of these branches. That PR opening is
what triggers the Xata GitHub App and the GitHub Actions workflow. Each PR gets
the normal GitHub Actions check/status and a sticky PR comment from the
workflow.

To rerun the same branch without pushing another commit, use GitHub Actions:
open `Xata PR branch`, choose `Run workflow`, then select the branch or enter
the branch name in the optional `branch` input. Manual runs write the same
access report to the workflow summary; PR-triggered runs also update the sticky
PR comment.

## Make The App-Side Database Change

Before opening the PR in the video:

1. Open the local app connected to the Xata `main` branch.
2. Choose `Alex Admin`.
3. Open `/access`.
4. Change `Leadership` / `Team` from `None` to `View`.
5. Switch to `Taylor Teammate` and open `/kb`.
6. Confirm Taylor's accessible article count increases by 7.

When the PR opens after this, the PR database branch should inherit that
current database state. The PR comment should show:

| User | Groups | Accessible articles |
| --- | --- | ---: |
| Taylor Teammate | team | 7 |

## Clean Up A Take

Merge or close the PR. The workflow deletes the Xata branch. If cleanup needs
to be repeated manually:

```bash
scripts/xata-branch.sh delete feat/demo-001
```

Then delete local branches when you no longer need them:

```bash
git switch main
git branch -D feat/demo-001
```
