# Proposal

## Why

Every account, transaction, recurrent item, todo, investment and budget is
visible to every signed-in user. No table says who owns a record, and no route
or page filters by user. `add-user-accounts` gave the app real users, and
`add-admin-user-management` lets an administrator create more of them. Without
isolation, a second user would see and could change the first user's finances.

This is backlog item AUT-009 and must land before a second user is created in a
real database.

## What Changes

- Records that hold personal data get an owner. The owner is stored on
  `Account`, `MonthBudget` and `Todo`. Every other personal record belongs to a
  user through its account, so it does not carry its own copy of the owner.
- Every API route, server-rendered page and server function that reads or
  writes personal data takes the signed-in user from the session and limits
  itself to that user's records.
- Another user's record is reported as not found (404), the same as a record
  that does not exist, so its existence is not revealed.
- A request that mixes users is rejected. For example, a transaction cannot use
  an account that belongs to someone else, and a recurrent item cannot be
  created on an account the user does not own.
- Totals and series (balances, monthly summary, expenses by kind, balance
  series, portfolio, performance, exposure, snapshots) include only the signed-in
  user's records.
- Market data stays shared: assets, prices, provider mappings and exposure
  snapshots. `Month` stays a shared calendar row.
- Each user has their own watchlist of favorite assets. It moves from the shared
  `Asset.is_favorite` flag to a new table, `UserFavoriteAsset`. API responses
  still return an `is_favorite` boolean per asset, now computed for the signed-in
  user, so the screens do not change.
- The daily job stays a single system-wide run. It processes every user's due
  items and does not use a session. Todos it creates take the owner from the
  recurrent item's account.
- **Migration:** existing accounts, month budgets and todos are assigned to the
  first administrator (the lowest-id user with role `ADMIN`). Assets currently
  flagged as favorite become that administrator's favorites.

## Capabilities

### New Capabilities

<!-- None. -->

### Modified Capabilities

- `authentication`: adds AUT-009 (data isolation per user).

The behavior of accounts, ledger, recurrent items, monthly model, investments,
portfolio analytics, metrics and todos does not change for a user who owns the
data. Their requirements stay as they are, and AUT-009 states the isolation
once for all of them.

## Impact

- **Affected code:** 78 non-test files use Prisma under `apps/web/app`, grouped
  in `design.md`. They are the API routes, nine server-rendered pages and tables, and the
  job and snapshot helpers. New shared helpers go in
  `apps/web/app/api/_lib/ownership.ts`.
- **Database:** `user_id` column and foreign key on `Account`, `MonthBudget`
  and `Todo`, a new `UserFavoriteAsset` table, and the `Asset.is_favorite`
  column removed after its values are copied. `MonthBudget` changes from one budget per month to one per user
  and month. One hand-written migration with a backfill.
- **Tests:** route tests that mock Prisma need a signed-in user. The Vitest
  `"@/"` alias is fixed as part of this change, because tests that load route
  files cannot resolve `@/` imports today.
- **Dependencies:** none.
- **Deploy order:** the migration needs an administrator to exist. Run the app
  with `add-user-accounts` and sign in once before applying it. Take a database
  backup first.

## Out of scope

- A per-user daily job and per-user job history. The backlog item JOB-007 was
  dropped because the job stays system-wide.
- Sharing an account between users, and any administrator view of other users'
  financial data.
- Row-level database security. Isolation is enforced in application code.

## Requirement IDs

- AUT-009 moves from the backlog into this change.
