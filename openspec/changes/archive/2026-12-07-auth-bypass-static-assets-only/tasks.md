# Tasks

## 1. Narrow the bypass (AUT-003, AUT-006)

- [x] 1.1 In `apps/web/middleware.ts`, add `isStaticAsset(pathname)` as designed
  (never under `/api/`; root-level image files; `/icons/` image files).
- [x] 1.2 Replace `pathname.includes(".")` with `isStaticAsset(pathname)`.
- [x] 1.3 Add a comment that new public folders must be added to the helper.
- [x] 1.4 Add the `// AUT-006 Dotted Paths Require Authentication` stamp next to
  the existing AUT-002/AUT-003 stamps.

## 2. Verification

- [x] 2.1 Without a session, check: `/api/accounts` and `/api/accounts/1.0` and
  `/api/accounts/1.0/expenses` return 401; `/accounts/1.0` and `/accounts/1.svg`
  redirect to `/login`; `/api/accounts/1%2e0` returns 401.
- [x] 2.2 Without a session, check that `/globe.svg` and `/icons/bbva.png` still
  return 200, and that `/login` renders with its assets.
- [x] 2.3 With a session, check that the accounts list, an account page and the
  account icons still work.
- [x] 2.4 Run `npx tsc --noEmit` in `apps/web` and confirm the error count is
  unchanged (16 before this change).
- [x] 2.5 Run `openspec validate --specs --strict`.
