# Demo PR Change

The reusable PR patch lives at:

```text
examples/demo-access-check.patch
```

It adds one more CI assertion: the PR database branch must contain both allowed
and denied access decisions. It does not change database data and does not
require a migration.

To create the next demo branch from a baseline commit/tag:

```bash
scripts/prepare-demo-branches.sh demo-baseline --push
```

By default this prepares one new branch with the next available suffix, such
as:

- `feat/demo-001`

To create several at once:

```bash
scripts/prepare-demo-branches.sh demo-baseline --push --n 5
```

When a PR opens from one of these branches, the Xata GitHub App creates the
matching database branch and the workflow verifies the app against the copied
branch data. The PR shows a GitHub Actions check/status and a sticky workflow
comment.
