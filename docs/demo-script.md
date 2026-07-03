# Rocketry KB Video Flow

## Beat 1: Start In GitHub

Open the repository on GitHub.

Narrative:

> This project has database-driven access rules. I want every pull request to
> prove the app still works against a real copy of the database, not local
> fixtures.

Show the repo and the feature branch that is already pushed but not yet opened
as a PR.

## Beat 2: Show The App And Change Data

Open the local app connected to the Xata `main` branch.

Choose `Alex Admin`, then open `/access`. Show that access rules are rows in
the database:

- the effective access table starts at 0 articles for non-admin users;
- each user still shows their group memberships;
- access changes are database rows, not fixtures.

Make one small database change in the UI:

| Space | Group | From | To |
| --- | --- | --- | --- |
| Leadership | Team | None | View |

Switch to `Taylor Teammate` and open `/kb`. Taylor's accessible article total
increases by 7 because the database permission changed.

Narrative:

> This is the kind of live database state I want CI to validate against. I am
> not exporting fixtures or rebuilding this data in the workflow.

## Beat 3: Install Or Confirm The GitHub App

Open the Xata console and install/configure the Xata GitHub App for this repo,
or briefly show that it is already installed for the project.

Narrative:

> When I open a PR, Xata creates a database branch with the same name as the
> Git branch. That branch is copied from `main`, including the current users,
> articles, groups, and permissions.

## Beat 4: Open The PR

Back in GitHub, open a PR from the prepared feature branch.

Open the Actions run. Show:

- the Git branch name;
- the Xata database branch step;
- the note that the workflow did not reseed;
- inherited row counts;
- the passing test suite.

## Beat 5: Read The PR Comment

Open the PR comment from the workflow. Show:

- the database branch name;
- the inherited database counts;
- the statement that CI did not reseed the branch;
- the effective access table generated from the branch data.

Call out the important row:

| User | Expected after UI change |
| --- | --- |
| Taylor Teammate | Groups include `team`; accessible articles `7` |

Narrative:

> The workflow is testing the app against the branch database that was copied
> from the live demo database. The tests derive expected behavior from the
> branch data, so they keep working as the database changes.

## Beat 6: Merge And Cleanup

Merge or close the PR.

Open the Xata console and show the PR database branch is gone after cleanup.

Narrative:

> The PR got a real database branch for validation. Main was not touched by the
> test run, and the temporary branch is removed when the PR is done.
