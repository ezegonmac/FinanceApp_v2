# Product Backlog

Functional work that is **not done yet and has no OpenSpec change**: planned
features, candidate ideas, and known defects. Everything else lives elsewhere:

- **Implemented behavior:** `openspec/specs/<area>/spec.md`.
- **Approved work in progress:** `openspec/changes/` (run `openspec list`).

When an item gets an OpenSpec change, remove it from this file. Its ID stays
with it in the change and, later, in the spec.

## ID rules

Full rules are in `.kiro/steering/documentation-principles.md` and
`docs/project-documentation-and-sdd-plan.md` §5.2. In short: IDs are permanent
and never reused, they are assigned when an item becomes concrete (even before
approval), and the prefix records the original area. Keep the ID when an item is
reclassified.

To get the next free number for a prefix, search `openspec/` (specs, changes and
archive) and this file for the highest existing number of that prefix.

| Prefix | Area | | Prefix | Area |
|---|---|---|---|---|
| `ACC` | Accounts | | `PFA` | Portfolio Analytics |
| `LED` | Ledger | | `MET` | Metrics & Reporting |
| `REC` | Recurrent Items | | `TOD` | Todos |
| `MON` | Monthly Model & Snapshots | | `MIL` | Financial Milestones |
| `MKT` | Market Data & Assets | | `AUT` | Authentication |
| `INV` | Investments & Positions | | `JOB` | Scheduled Jobs |
| `GEN` | Area not yet known | | `ADM` | Administration & Debug |

**Status:** `Planned` (wanted, not built) · `Candidate` (idea kept, not approved)
· `Defect` (known bug, no change yet).

## Items

| ID | Item | Status |
|---|---|---|
| LED-016 | Soft delete for ledger items via `CANCELLED`: keep the record, reverse the balance for completed items, mark cancelled items in listings, coexist with hard delete, allow restoring. | Candidate |
| REC-007 | Pause and resume recurrent items (no API path today). | Planned |
| REC-008 | Modify a recurrent item's start/end dates and frequency (no API path today). | Planned |
| REC-009 | Status transitions after creation, including `CANCELLED` (no API path today). | Planned |
| MON-007 | Monthly splits: planned allocations at the start of the month versus real. Owned by the Monthly Model; execution depends on recurrent transactions. | Planned |
| MET-005 | Year analytics: yearly totals of incomes, expenses and transactions. | Planned |
| PFA-006 | Allocation drift: target allocation per asset, drift against current, and contribution suggestions without selling. | Planned |
| MIL-001 | Financial milestones: invested amount, net worth, portfolio value and expense coverage, with progress and first-reached date. | Planned |
| JOB-005 | Dedicated scheduled price-sync job for tracked assets. | Planned |
| JOB-006 | Server cron automation for the daily job (operational). | Planned |
| AUT-009 | Data isolation per user: every record that holds personal data belongs to one user and every query and page is scoped by the signed-in user, so one user cannot read or change another's data. `Month` stays a shared calendar row because it holds no personal data. Tables with personal data carry the owner (`Account`, `MonthBudget`, and any table not reachable through an account). Market data (assets, prices, exposure) stays shared. Open: how existing data is assigned to the first administrator, and which child tables also store the owner directly. Depends on the change `add-user-accounts`. | Planned |
| AUT-010 | Administrator user management: an administrator creates users (including other administrators), changes roles, resets passwords and deactivates users, and the last administrator cannot be removed or demoted. The admin panel page, its server action (`app/admin/actions.ts`) and `/api/admin/*` check the administrator role themselves: today they rely only on the login check in the proxy and have no check of their own, so any signed-in user could run the daily job. The role is read from the database, not only from the session token, so a demotion takes effect at once. Must land before a second user can be created. An administrator manages users but cannot see other users' financial data (decided). Open: how a new user gets a first password (temporary password set by the administrator, or an invite link). Depends on `add-user-accounts`. | Planned |
| JOB-007 | Run the daily job once per user, with the run record and idempotency keyed by user and Madrid date. Depends on AUT-009. | Planned |
| ACC-008 | Shift-click on a row of the Accounts table does not open the account in a new tab. | Defect |
| GEN-001 | Sort, filter and search the lists of accounts, transactions, incomes and expenses, beyond the existing month filter and pagination. | Planned |
| MKT-008 | Currency on asset plots. The README reports that plots always show `$` and ignore the asset's currency. Checked so far: the price chart axis and marker detail card use the asset's currency, but marker tooltips show `$` for any currency other than EUR or GBP. Other plots are not checked yet. | Defect |
| INV-009 | Deleting an asset that has investments probably fails with a 500, because `Investment.asset_id` has no cascade. Not run. | Defect |
| INV-010 | A pending SELL is not rechecked against current holdings when it is processed, and cancelling a completed BUY does not check later SELLs, so holdings can become negative. | Defect |
| INV-011 | `assets/[id]/position` returns zeros for an unknown asset instead of a 404. | Defect |
| PFA-007 | The positions `total_invested` figure ignores SELLs. | Defect |
| PFA-008 | A position without a price counts in invested amount but not in value, so P&L is understated. | Defect |
| PFA-009 | Operations without `executed_at` are excluded from performance but included in positions, so the two views can disagree. | Defect |
| PFA-010 | TWR is approximated using current prices rather than prices at each cash flow. | Defect |
| PFA-011 | Country exposure is empty for funds, ETFs and ETPs, because the Yahoo fetcher returns no country data for them. | Defect |

The defects above, except where noted, were found by reading the code and have
not been reproduced against a running app.

## Ideas without an ID yet

Too vague to specify, so they get no ID until they become concrete.

- Prioritize icons and visual cues across the UI.
- Improve the cleanliness and usability of the data-driven screens.
- A calendar for visualizing dates.
- Improve the user model beyond the simple one in `add-user-accounts` (id, email, password hash, role). Candidates: display name, active flag, last login, password change by the user.
- Security hardening of authentication, to do after the basics: login rate limiting (none today), password reset, email verification, and session revocation (JWT sessions cannot be revoked before they expire).

## Candidate directions without an ID yet
Source: a design discussion about lowering the barrier to start and maintain the
app. These are kept without IDs on purpose: they may be split, merged or dropped.
Assign an ID when an item becomes concrete. The multi-user foundation already
has IDs and a change.

**Problem.** Starting requires entering every account balance and recurrent item by hand, checking that everything is coherent, and updating it every month.

**Scope decision.** The app stays at month level: income, expenses, savings and the amount invested per product at month end. Item-level chat questions (for example "how much did I spend on food?") are out of scope for now.

### Multi-user foundation
Users stored in the database with hashed passwords, then data ownership, then a
per-user daily job. Do this before bank connections or imported data exist,
because adding ownership afterwards means changing every table and query. Out of
scope for now: signup flow, billing, email verification.
- Users and login: OpenSpec change `add-user-accounts` (AUT-007, AUT-008).
- Data isolation: AUT-009 in the items table above.
- Administrator user management and admin-only pages: AUT-010 in the items table above.
- Per-user daily job: JOB-007 in the items table above.

### Guided month-end close
A screen prefilled from the previous month for entering month-end balances and
amounts invested. Useful without any integration.

### Statement upload and import
Upload CSV or PDF statements for accounts that cannot be synced. Rules classify
each transaction first (own-account transfer, income, expense, investment) and a
small AI model handles the remainder.
- Month totals come mostly from balance changes, so classification is only needed
  to separate transfers, savings and investments from spending.
- The AI proposes changes and the user confirms a draft before anything is saved.
- Imports are idempotent, so uploading the same statement twice creates no
  duplicates.

### Recurrence detection
Suggest recurrent items from imported history ("12.99 monthly, create it?").

### Balance reconciliation
Compare the real balance entered by the user with the app balance and offer an
adjustment for the difference.

### AI consent and usage cap
- AI features are opt-in and the app works without them.
- Send the minimum data: merchant text and amount direction, no IBANs or names.
- A per-user monthly usage cap on AI calls.
- Use a hosted provider behind a thin abstraction so it can be switched. An EU
  region or EU provider is easier to justify once other users' data is involved.

### Open banking sync
Automatic balance and transaction updates.
- Expected coverage, **unverified**: Santander and Revolut are standard PSD2
  banks. Trade Republic is uncertain. My Investor is unlikely, because PSD2
  covers payment accounts and not securities accounts. Binance is not a bank and
  would need a read-only API key pasted by the user.
- Aggregator pricing and availability are **not verified**. The Enable Banking
  pricing page returned 404, and GoCardless and Tink were not checked.
- Accessing other users' bank data is regulated, so a licensed or registered
  provider is needed before this goes beyond personal use.

### MCP server
A thin adapter over the same domain operations, for users who prefer ChatGPT or
Kiro. Remote use needs OAuth, which the current single-user auth does not
provide. Build after the operations layer exists.

### Estimated AI cost (assumption, not measured)
Assumed workload: about 100k input and 15k output tokens per user per month
(5 statements, about 500 transactions). From the provider pricing pages at the
time of writing:

| Model | Price per 1M tokens (input / output) | Cost per user per month |
|---|---|---|
| Claude Haiku 5.5 | $0.10 / $0.50 | about $0.02 |
| GPT-5-mini | $0.25 / $2.00 | about $0.06 |
| Claude Sonnet 5 | $2 / $10 | about $0.35 |

### Open questions
- Will the app stay single-user for a while, or does multi-user start soon?
- Which aggregator, and does it cover Santander and Revolut at a viable price?
- Can positions in investment accounts be synced at all, or only entered
  manually or from statements?
- Which AI provider and region, given the data is financial?

## Technical and project tasks

Not functional requirements, so they have no requirement IDs.

- Containerize the app with Docker (the database already runs in Docker).
- Fix the Prisma console, reported as not working.
- Create the packages `mobile`, `shared` (shared types and utilities) and `api`.
- Deploy a production version.
- Upload the ERD to dbdocs and update `erd.png`.
- Build a covering automated test suite. Most areas currently have no tests.
- Write UI requirements for two screens that are already built, taken from the
  retired Kiro specs `edit-account-details` and `investments-ui`. The
  components exist (`EditAccountForm`, `AccountInvestmentsView`,
  `InvestmentsTable`, `AddInvestmentForm`), but their behavior below was not
  checked against the code.
  - **Edit account:** an edit button on the account detail page opens a modal
    with the current name, icon and active status. Saving sends only the changed
    fields, closes the modal and refreshes the page. Inputs and buttons are
    disabled while saving, errors are shown, and an empty or whitespace-only name
    is blocked before submitting.
  - **Investments section** on the account detail page, below transactions:
    - A paginated table (10 rows per page) shows ticker, type, units, unit
      price, total, status, month and description. BUY/SELL and the
      PENDING/COMPLETED/CANCELLED statuses are styled differently. The next
      chunk is prefetched near the end of the loaded data.
    - "Refresh" and "Add investment" buttons, plus loading and error states.
    - The add form has an asset dropdown (ticker and name, with loading and
      error states), a BUY/SELL toggle defaulting to BUY, units, unit price, an
      optional description and a month picker. It requires an asset and positive
      units and price, disables itself while submitting, shows API errors, and
      resets and refreshes the table on success.
    - A cancel action on every row that is not already cancelled.
- `prisma migrate dev` asks to reset the local database because the migration `20260711110601_add_asset_is_favorite` was edited after it was applied (commit `f0626d1`, "Fix missing migration", after the local apply on 2026-07-18). `migrate deploy` still works. Decide how to realign the local migration history without losing data, and avoid editing applied migrations.
- `packages/db/prisma.config.ts` runs `console.log(env("DATABASE_URL"))`, which prints the database URL, including the password, in every Prisma command's output.
- Vitest alias `"@/"` in `apps/web/vitest.config.ts` resolves `@/lib/x` to a path without a separator, so tests that load a file importing `@/...` fail with "Cannot find package" (seen in `accounts/[id]/investments/investments.property.test.ts`). The files `financial-products/prices/route.test.ts` and `prices.property.test.ts` also fail, because their mock of `priceSyncAlgorithm` lacks `getFirstTradeDate`. Seen while running the full suite on 2026-12-07 (3 files, 2 tests failed); not compared against an earlier commit.
- Fix the dev-log warning `unexpected export *` for `packages/db/generated/prisma/client.js`. Observed: `packages/db/src/index.ts` runs `export * from "../generated/prisma/client"`, and that generated file is CommonJS (`module.exports = { ...require('.') }`, from the `prisma-client-js` generator). Next.js reports it can't statically list the exports. Options not evaluated yet: list the export names in `index.ts`, or switch to Prisma's newer `prisma-client` generator, which emits ESM. It is a warning and the app runs.
- Fix the 16 existing TypeScript errors (`DataTable` `headerClassName`,
  `ZodError.errors`, `refresh`, pagination index access). Check with
  `cd apps/web && npx tsc --noEmit`.
- Remove the empty directory `app/api/financial-products/assets/[assetId]/investments/`.
- Correct the misleading comment in `app/api/_lib/financialProducts/types.ts`.

## Drafts

Detail carried over from the earlier free-form proposals for items that are
planned but have no OpenSpec change yet. When an item is approved, use its draft
as the starting point for `/opsx-propose` and delete the draft here.

### PFA-006 Allocation drift

**Goal.** Let the user define a target allocation for investment assets, compare
it with the current portfolio allocation, highlight the drift, and suggest how a
new contribution could be split to move closer to the target without selling.
Displayed with a circular plot.

**Requirements.**
- Define a target percentage per portfolio asset; the total must equal 100%, and
  a configuration that does not is rejected with a validation error.
- Calculate the current allocation from the latest asset prices; if prices are
  missing or stale, sync them first.
- Show target, current allocation and drift (current minus target) per asset.
- Accept a hypothetical contribution amount and suggest how to distribute it,
  prioritizing underweight assets and never assigning money to overweight ones.

**Edge cases.** An asset has no current price; an asset is held but has no target;
a target asset has no position; the portfolio has no invested value; the
contribution is zero or negative; the contribution cannot fully rebalance; an
asset is overweight and could only be corrected by selling.

**Out of scope.** Executing purchases or sales; sell-based rebalancing;
tax-aware rebalancing; fees and purchase minimums; fractional-share
restrictions; multi-currency or FX-adjusted allocation.

**Notes.** Suggestions are derived data and are not persisted. Consider keeping
target configuration separate from current positions. Multiple strategies or
portfolios could come later.

**Open question.** The original draft says targets must total 100%, and also that
any remainder would be shown as "Other". These conflict and need a decision.

### MIL-001 Financial milestones

**Goal.** Track meaningful financial milestones (invested capital, net worth,
portfolio value, progress against annual expenses) and show when they are
reached. Nothing is implemented: there is no model, route or UI.

**Requirements.**
- Define a milestone by a metric and a target value. Supported metrics: total
  invested amount, net worth, portfolio value, expense coverage.
- Calculate progress, and show completed and upcoming milestones.
- Record the first date a milestone was reached.
- Re-evaluate incomplete milestones when a metric changes.
- A completed milestone stays completed, with its original reached date, if the
  metric later falls below the target.

**Edge cases.** Insufficient historical data; a zero or negative target; a
milestone created after its target was already reached; expense history too short
for a reliable coverage figure; historical data changing so the original reached
date is no longer valid.

**Out of scope.** Social sharing; notifications or alerts; gamification;
automatic goal creation or recommendations; forecasting when a milestone will be
reached.

**Notes.**
- Possible model: `financial_milestones` with `metric`, `target_value`,
  `reached_at`. Possible metrics: `INVESTED_AMOUNT`, `NET_WORTH`,
  `PORTFOLIO_VALUE`, `EXPENSE_COVERAGE_MONTHS`.
- Progress is `currentValue / targetValue * 100`, capped at 100% for display.
- For a milestone created after the target was reached, historical portfolio
  data can determine the original reached date.
- Expense coverage should use an average (trailing 12 months when enough data
  exists), not a single month.
- Reuse the existing portfolio and metric calculations, and keep definitions
  independent of the UI so new milestone types can be added.

### JOB-005 Dedicated price-sync job

**Goal.** A scheduled job that incrementally refreshes price data for all tracked
assets. The earlier file was only a TODO comment.

**Requirements.**
- Endpoint `POST /api/internal/jobs/sync-financial-products`, authorized with the
  same Bearer `CRON_SECRET` as the daily job.
- Query all tracked assets and, for each, run the price sync with an appropriate
  timeframe to fill gaps.
- Run daily, or more often for intraday assets.
- Idempotent: safe to run multiple times.

**Notes.** Example schedule: `0 */4 * * *` calling the endpoint with
`Authorization: Bearer <CRON_SECRET>`.
