# Rocketry KB Contract

Rocketry KB is a knowledge-base manager with path-based group permissions.

## Identity

There is no real authentication in the demo. The selected user is stored in a
`demo_user` cookie.

## Permissions

Global permissions live in `global_permissions`:

- `kb:admin`: full access to every article and the access-rule screen.
- `kb:manage_permissions`: can manage space access.

Space access lives in `path_permissions` and is shown in the UI as one access
level:

- `None`
- `View`
- `Edit`

Those access levels map to internal article permissions:

- `article:read`
- `article:update`

A path permission applies to a group and a path prefix, such as `/internal` or
`/leadership`. A user's effective article permissions are the union of:

- the path rules for groups the user belongs to;
- all article permissions when the user has `kb:admin`.

Users can create articles in spaces where they have `Edit` access.
Unknown users, unknown articles, and missing path rules deny by default.

## Branch Validation

The test suite reads users, articles, groups, and path permissions from the
connected Xata database branch. It derives expected access from those branch
rows and compares the app permission engine to that result.

PR CI must not seed data. The PR branch should inherit the current `main`
database data, then apply only migrations introduced by the PR.
