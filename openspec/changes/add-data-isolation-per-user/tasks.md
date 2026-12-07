# Tasks

Work in order. Do not create a second user in a real database before section 10
passes.

## 1. Schema and migration (design decisions 1, 5, 8)

- [ ] 1.1 Back up the database and confirm an administrator exists (sign in once
  with the current app if `User` is empty).
- [ ] 1.2 In `packages/db/prisma/schema.prisma`, add `user_id` with a relation to
  `User` and an index on `Account`, `MonthBudget` and `Todo`, add the reverse
  relations on `User`, and change `MonthBudget` to
  `@@unique([user_id, month_id])`. Add `UserFavoriteAsset` with its relations
  (design decision 7) and remove `Asset.is_favorite`.
- [ ] 1.3 Write the migration by hand with the four steps per table, the
  `MonthBudget` index swap, and the favorites copy and column drop, then apply
  it with `prisma migrate deploy`.
- [ ] 1.4 Run `prisma migrate diff` from the migrated database to the schema and
  confirm no difference. Confirm every existing account, month budget and todo
  has the administrator's id, and that the number of `UserFavoriteAsset` rows
  equals the number of assets that were favorites before the migration (count
  them before applying it).
- [ ] 1.5 Run `prisma generate`.

## 2. Test setup and shared helpers (design decisions 2, 3, 9)

- [x] 2.1 Fix the `"@/"` alias in `apps/web/vitest.config.ts` and confirm
  `accounts/[id]/investments/investments.property.test.ts` loads.
- [ ] 2.2 Add `apps/web/app/api/_lib/ownership.ts` with `userIdOrResponse`, the
  filter builders, `findOwnAccount`, `ownsAllAccounts` and `notFound`.
- [ ] 2.3 Unit tests for the helpers, including a missing session and an account
  that belongs to someone else.
- [ ] 2.4 Add a small test helper for route tests that mocks the signed-in user,
  so each group's tests can switch between user A and user B.

## 3. Accounts and their nested resources

- [ ] 3.1 `api/accounts/route.ts`: list only own accounts, create with the
  session user as owner.
- [ ] 3.2 `api/accounts/[id]/route.ts`: read, update and delete only own accounts.
- [ ] 3.3 Nested routes under `api/accounts/[id]/`: `expenses`, `incomes`,
  `transactions`, `recurrent-expenses`, `recurrent-incomes`,
  `recurrent-transactions`, `recurrent-investments`, `investments`,
  `investments/positions` and `investments/price-check`. Each checks that the
  account is owned before reading or writing. Transactions also check the
  counterpart account.
- [ ] 3.4 Pages `accounts/page.tsx` and `accounts/[id]/page.tsx`: own accounts
  only, `notFound()` for another user's account.
- [ ] 3.5 Two-user tests for this group.

## 4. Ledger routes (top level)

- [ ] 4.1 `api/expenses`, `api/incomes`, `api/transactions` (list and create):
  list own, and create only on owned accounts (both accounts for transactions).
- [ ] 4.2 `api/expenses/[id]`, `api/incomes/[id]`, `api/transactions/[id]`:
  read, update and delete only own records.
- [ ] 4.3 Pages `expenses/[id]`, `incomes/[id]`, `transactions/[id]`:
  `notFound()` for another user's record.
- [ ] 4.4 Two-user tests, including a transaction that uses another user's
  account.

## 5. Recurrent items (top level)

- [ ] 5.1 `api/recurrent-expenses`, `recurrent-incomes`, `recurrent-transactions`
  and `recurrent-investments`, list and create: own only, owned accounts only.
- [ ] 5.2 The four `[id]` routes: own records only.
- [ ] 5.3 Two-user tests.

## 6. Todos (design decision 4)

- [ ] 6.1 `api/todos` list and create: own only, and referenced accounts and
  recurrent items must be owned.
- [ ] 6.2 `api/todos/[id]/complete`, `skip` and `reopen`: find with the owner,
  and check any account they act on.
- [ ] 6.3 Page `todos/page.tsx`: own todos only.
- [ ] 6.4 Two-user tests.

## 7. Months, budgets and snapshots (design decisions 5, 6)

- [ ] 7.1 `api/months/[year]/[month]/incomes`, `expenses`, `transactions`:
  items of that month for the user's accounts only.
- [ ] 7.2 `api/months/[year]/[month]/snapshots`: own accounts only.
- [ ] 7.3 `api/months/[year]/[month]/budget`: read and write the budget for the
  session user, using the compound key.
- [ ] 7.4 `api/months/route.ts` and `api/months/[year]/[month]/route.ts`: confirm
  they only touch the shared `Month` row, and that any totals they return are
  scoped.
- [ ] 7.5 Two-user tests, including two users setting a budget for the same month.

## 8. Metrics

- [ ] 8.1 `api/metrics/balances`, `monthly-summary`, `expenses-by-kind` and
  `account-balance-series`: compute from the user's accounts and records only,
  including the account aggregate in `monthly-summary`.
- [ ] 8.2 Two-user tests with different totals per user.

## 9. Investments and portfolio (design decision 7)

- [ ] 9.1 `api/financial-products/assets/[id]/investments`, `position`,
  `summary` and `sparklines`: holdings scoped to the user, asset data shared.
- [ ] 9.2 `api/investments/exposure`, `performance`, `performance/history` and
  `performance/asset/[assetId]`: scoped to the user.
- [ ] 9.3 Pages `investments/page.tsx` and `investments/performance/page.tsx`:
  own holdings only.
- [ ] 9.4 Favorites: change `assets/[id]/favorite` to add or delete the
  session user's row, and add a per-user `is_favorite` to the responses of
  `assets`, `assets/[id]` and `assets/summary`, which also filters by the user's
  favorites. Keep the response field name and type, and confirm the watchlist,
  selector and detail screens still work without changes.
- [ ] 9.5 Check `api/financial-products/compare`, `prices`, `search` and
  `assets/[id]/exposure` return no per-user data, and note that in the code review.
- [ ] 9.6 Two-user tests, including that user B sees the shared asset but none of
  user A's positions, and that a favorite set by user A is not a favorite for
  user B.

## 10. Daily job, review and live check

- [ ] 10.1 In the job processors that create todos, set `user_id` from the
  recurrent item's account owner. Confirm the processors read no session.
- [ ] 10.2 Review every `prisma.` call on `account`, `income`, `expense`,
  `transaction`, `recurrent*`, `investment`, `monthSnapshot`, `monthBudget` and
  `todo` in the 78 files, and confirm each one is scoped, or is job or snapshot
  code that works on ids. List any exception in a code comment.
- [ ] 10.3 With a database backup taken first, insert a second user with a known
  password directly in the database and give them one account with a few records.
- [ ] 10.4 Signed in as each user, confirm: lists and pages show only their own
  data, the other's ids give 404 on read, update and delete, creating on the
  other's account is refused, and balances, monthly summary, budget, portfolio
  and performance differ per user.
- [ ] 10.5 Run the daily job once and confirm it still processes both users and
  that any todo it creates has the right owner.
- [ ] 10.6 Delete the second user and their test data.

## 11. Documentation and wrap-up

- [ ] 11.1 Update `.kiro/steering/product.md` (it says the app is designed for a
  single user and describes data as not separated) and `.kiro/steering/structure.md`
  for `_lib/ownership.ts`.
- [ ] 11.2 Add the rule to `.kiro/steering/structure.md`: every route and page that
  reads personal data scopes it with the helpers.
- [ ] 11.3 On archive, update the Purpose of `openspec/specs/authentication/spec.md`
  if it still describes a single user, and `openspec/specs/accounts/spec.md` only if
  it contradicts the isolation rule.
- [ ] 11.4 Remove AUT-009 from `docs/product-backlog.md`.
- [ ] 11.5 Run `npm run test`, `npx tsc --noEmit` (error count not higher than
  before this change) and `openspec validate --specs --strict`.
