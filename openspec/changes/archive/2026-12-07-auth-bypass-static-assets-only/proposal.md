# Proposal

## Why

The authentication middleware skips the session check for any path that contains
a dot, on the assumption that such a path is a static asset. Ids that contain a
dot reach protected routes without a session. This was reproduced against a
running app with no session cookie:

- `GET /api/accounts/1.0` returned 200 with the full account record.
- `GET /api/accounts/1.0/expenses` returned 200 with the expenses list.
- `GET /accounts/1.0` rendered the account page with no redirect to `/login`.
- `GET /api/accounts` correctly returned 401.

The same check applies to every method, so writes on these paths are exposed in
the same way (not tried). This is backlog item AUT-006.

## What Changes

- Only real static assets skip authentication, instead of any path with a dot.
  A static asset is a file in `apps/web/public`: a single-segment path at the
  root, or a path under `/icons/`, with an image or font extension.
- API paths never qualify as static assets.
- The other bypasses stay as they are: `/login`, `/api/auth`, `/api/internal/`,
  `/_next`.

## Capabilities

### New Capabilities

<!-- None. This change modifies the existing authentication capability. -->

### Modified Capabilities

- `authentication`: AUT-003 narrows the static-asset bypass; AUT-006 is added to
  state that dotted paths are otherwise authenticated.

## Impact

- **Affected code:** `apps/web/middleware.ts` only.
- **Consumers:** the pages and the account icons (`/icons/*.png`, `/icons/*.jpeg`)
  must still load without a session on the login page. Nothing else relies on
  the dot rule.
- **No database schema change.**
- **Requirement IDs:** keeps AUT-003; AUT-006 moves from the backlog into this
  change and is removed from `docs/product-backlog.md`.
