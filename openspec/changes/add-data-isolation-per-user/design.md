# Design

## Context

Observed in the code:

- `packages/db/prisma/schema.prisma`: `Account` is the root of personal data.
  `Income`, `Expense`, `RecurrentIncome`, `RecurrentExpense`,
  `RecurrentInvestment` and `Investment` have an `account_id`. `Transaction` and
  `RecurrentTransaction` have `from_account_id` and `to_account_id`. The
  `Recurrent*Run` tables point to their recurrent item. `MonthSnapshot` has an
  `account_id`.
- `Todo` has optional `account_id`, `from_account_id`, `to_account_id`,
  `recurrent_expense_id` and `recurrent_transaction_id`, so a todo may point to
  no account at all.
- `MonthBudget` has `month_id @unique` and nothing else that identifies a person.
- `Asset.is_favorite` is one boolean per asset. It is read by `assets/summary`
  (`where: { is_favorite: true }`), toggled by `assets/[id]/favorite`, and used by
  `AssetSelector`, `FinancialProductsView` and `WatchlistPanel` from the `is_favorite`
  field of the asset list.
- `Month` is a year and month, `JobRun` is unique per job name and Madrid date,
  and `Asset`, `AssetPrice`, `AssetProviderMapping`, `AssetPriceSyncRange`,
  `ExposureCategory`, `ExposureCategoryMapping` and `AssetExposureSnapshot` hold
  market data.
- 78 non-test files under `apps/web/app` call Prisma:

| Group | Files |
|---|---|
| `api/accounts` (account routes and nested resources) | 12 |
| `api/expenses`, `incomes`, `transactions`, `recurrent-*` (top level) | 14 |
| `api/months` | 7 |
| `api/metrics` | 4 |
| `api/todos` | 4 |
| `api/investments` | 4 |
| `api/financial-products` | 10 |
| `api/admin` | 1 |
| `api/_lib` (jobs, snapshots, exposure, price sync) | 13 |
| Pages and tables (`accounts`, `expenses/[id]`, `incomes/[id]`, `transactions/[id]`, `investments`, `investments/performance`, `todos`, `admin/jobs-table`) | 9 |

- Routes read ids from the URL and call Prisma directly. Pages are server
  components that call Prisma directly.
- `requireUserId()` exists in `lib/currentUser.ts` and throws without a session.
- `recalculateMonthSnapshot(accountId, monthId)` works on ids, so it does not
  depend on a user.

## Goals / Non-goals

Goals: no user can read or change another user's personal data through any route
or page, and existing data keeps working for its owner.

Non-goals: see "Out of scope" in the proposal.

## Decisions

### 1. Where the owner is stored

Add `user_id` (required, foreign key to `User`, indexed) to three tables, and a
new table for watchlists (decision 7):

- `Account`: the root. Everything attached to an account is owned through it.
- `MonthBudget`: it has no account.
- `Todo`: it can exist without any account.

All other personal tables are scoped through their account with a relation
filter, for example `where: { account: { user_id } }`. For `Transaction` and
`RecurrentTransaction` the filter checks both the source and the destination
account.

Alternatives considered:

| Option | Why not |
|---|---|
| `user_id` on every table | Many more columns and indexes, a larger migration, and a copy that can disagree with the account's owner. |
| A Prisma client extension that adds the filter to every query | Hides the rule in one place and is hard to review. It also needs to know which models and relations to scope. Possible later as a second layer of protection. |
| Database row-level security | Not available in MariaDB. |

The cost of the chosen option is that every query must remember the filter. The
helpers in decision 2 and the two-user tests in the tasks are there to catch a
missed one.

### 2. Shared helpers

New file `apps/web/app/api/_lib/ownership.ts`:

- `userIdOrResponse()`: returns the signed-in user's id, or a 401 JSON response
  when there is no session. Routes start with
  `const user = await userIdOrResponse(); if (user instanceof Response) return user;`.
- Filter builders so the shape is written once: `ownAccount(userId)` gives
  `{ user_id: userId }`, `viaAccount(userId)` gives `{ account: { user_id: userId } }`,
  and `viaTransactionAccounts(userId)` gives both the source and destination
  account filters.
- `findOwnAccount(userId, accountId)`: returns the account or null.
- `ownsAllAccounts(userId, accountIds)`: true only when every id belongs to the
  user. Used before creating anything that references accounts.
- `notFound(entity)`: the standard 404 response, with the same body for a record
  that does not exist and one owned by someone else.

Pages call `requireUserId()` and `notFound()` from `next/navigation`.

### 3. Status codes

Other users' records give 404, not 403, so ids cannot be probed. An account
reference in a request body that the user does not own also gives 404 for the
account. Validation errors keep their current 400 codes. A missing session gives
401, as today.

### 4. Todos

- A todo created from the UI or API takes the user from the session. If it
  references accounts or recurrent items, those must be owned by the user, using
  the same checks as other creates.
- A todo created by the daily job takes the owner from the recurrent item's
  account.
- `complete`, `skip` and `reopen` find the todo with `where: { id, user_id }`.
  Where they act on accounts, those accounts are checked as well.

### 5. Month budgets

`MonthBudget` changes from `month_id @unique` to `@@unique([user_id, month_id])`.
The budget route upserts on that compound key. `Month` itself stays shared, and
`prisma.month.upsert` keeps working as today.

### 6. Daily job and snapshots

The job stays a system-wide run with one `JobRun` per Madrid date. It finds due
items by status and month and does not read a session, so no query needs a user.
Only the todo creation in the processors changes (decision 4). Snapshot
recalculation works on account and month ids and needs no change. A route that
recalculates all snapshots for a month can recalculate every user's accounts,
which is correct but does more work than needed. That is left as is.

The backlog item JOB-007 (a per-user job) was dropped: with a system-wide job
there is nothing to build.

### 7. Investments, market data and favorites

`Investment` and `RecurrentInvestment` are scoped through their account. The
asset catalog is shared, so asset search, price and asset-exposure routes stay as
they are. Routes that return a user's holdings, or asset data combined with
holdings, are scoped: `assets/[id]/investments`, `assets/[id]/position`, the
per-user figures in `assets/summary` and `assets/sparklines`, `investments/exposure`,
`investments/performance` and its sub-routes, and `accounts/[id]/investments/*`.

Favorites become per user with a join table:

```
model UserFavoriteAsset {
  id         Int      @id @default(autoincrement())
  user_id    Int
  asset_id   Int
  created_at DateTime @default(now())
  user  User  @relation(fields: [user_id], references: [id])
  asset Asset @relation(fields: [asset_id], references: [id])
  @@unique([user_id, asset_id], name: "user_asset")
  @@index([asset_id])
}
```

- `Asset.is_favorite` is removed after the migration copies its values.
- The favorite toggle route adds or deletes the row for the session user. The
  response keeps its shape.
- Routes that return assets (`assets`, `assets/[id]`, `assets/summary`) add
  `is_favorite` to each asset by checking the signed-in user's rows, for example
  with `include: { favorites: { where: { user_id }, select: { id: true } } }` and
  a mapping to a boolean. The field name and type stay the same, so the screens
  need no change. `assets/summary` filters by the user's favorites.
- A user adding an asset to the catalog adds it for everyone. Only the watchlist
  is personal.

### 8. Migration

One hand-written migration. `prisma migrate diff` gives only the final state, and
the backfill has to run before the columns become required. For each of `Account`,
`MonthBudget` and `Todo`:

1. `ALTER TABLE ... ADD COLUMN user_id INTEGER NULL`.
2. `UPDATE ... SET user_id = (SELECT MIN(id) FROM User WHERE role = 'ADMIN')`.
3. `ALTER TABLE ... MODIFY user_id INTEGER NOT NULL`.
4. Add an index and the foreign key to `User(id)`.

For favorites: create `UserFavoriteAsset`, insert one row per asset with
`is_favorite = true` for the first administrator, then drop `Asset.is_favorite`.
If there is no administrator, the insert adds no rows (the select returns nothing)
and the favorites are lost, so the backup and the deploy order matter here too.

For `MonthBudget`, add a plain index on `month_id` before dropping the unique
index (the foreign key needs one), then add `UNIQUE (user_id, month_id)`.

After writing it, run `prisma migrate diff` from the migrated database to the
schema and confirm there is no difference.

Failure mode: if rows exist and no administrator exists, step 3 fails because
`user_id` stays null. MariaDB does not roll back schema changes, so the table
keeps the nullable column. The fix is to create the administrator by signing in
once and then finish by hand or re-run from the failed step. The proposal states
the deploy order (sign in once with `add-user-accounts` before this migration)
and requires a backup. On an empty database the migration works without an
administrator.

### 9. Tests

- Unit tests for each helper.
- For every route group, tests with two users: user B gets a 404 for user A's
  record, cannot create on user A's account, and lists show only B's records.
  Existing route tests that mock Prisma add a mocked signed-in user and keep
  their current expectations.
- The `"@/"` alias in `apps/web/vitest.config.ts` is fixed (it resolves
  `@/lib/x` without a path separator), because tests that load route files
  importing `@/...` fail without it.
- A live two-user check against the database at the end (tasks, section 10).

## Risks

- **A missed query leaks data.** This is the main risk. Mitigations: the file
  inventory above, the helpers, two-user tests per group, and a final grep for
  every `prisma.` call on a personal model that has no owner filter.
- **Partial states are unsafe.** Until every group is done, some routes leak. Work
  in order, do not merge half way, and do not create a second user in a real
  database before the live check passes.
- **Migration on an unusual database.** Covered in decision 8.
- **Client code that assumes global data.** Components fetch the same API paths,
  so they should keep working. The live check covers the main pages.

