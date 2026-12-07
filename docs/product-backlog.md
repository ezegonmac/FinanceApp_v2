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
| MKT-008 | Asset plots ignore currency conversion and always show `$`. | Defect |
