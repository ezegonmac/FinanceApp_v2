# Investments & Positions Specification

## Purpose

Records buy and sell operations of tracked assets per account, applying their
cash impact to the account balance under the same monthly PENDING→COMPLETED
lifecycle as the ledger. Positions (net units held, amount invested, current
value) are derived per account and asset.

## Requirements

### Requirement: INV-001 Create a BUY or SELL Operation

The system SHALL create an investment operation via
`POST /api/accounts/[id]/investments` in manual mode (units and unit price) or
amount mode (total amount with an execution date whose price is looked up).

#### Scenario: Manual mode

- **WHEN** the user submits units and a unit price
- **THEN** the system records the operation with total amount equal to units times unit price, rounded to two decimals

#### Scenario: Amount mode

- **WHEN** the user submits a total amount and an execution date
- **THEN** the system synchronizes prices around that date, ignoring a failed synchronization
- **AND** uses the price on that date, or the most recent earlier price, as the unit price
- **AND** derives the units as the total amount divided by that price, rounded to six decimals

#### Scenario: Both modes provided

- **WHEN** the user submits units, a unit price and a total amount
- **THEN** the system uses the units and unit price

#### Scenario: Invalid input

- **WHEN** neither units with a unit price nor a total amount is given, a number is not positive, or amount mode has no execution date
- **THEN** the system returns a 400 status

#### Scenario: No price available

- **WHEN** amount mode finds no price on or before the execution date
- **THEN** the system returns a 400 status and records nothing

#### Scenario: Unknown account or asset

- **WHEN** the account or the asset does not exist
- **THEN** the system returns a 404 status

#### Scenario: Execution date

- **WHEN** an execution date is given as a full date and time
- **THEN** the system keeps it as given
- **AND** for a date-only value on a daily-priced asset, aligns it to that day's stored price timestamp, or the start of the day when there is none
- **AND** when none is given, uses the current time for a completed operation and leaves it empty for a pending one

#### Scenario: Exposure data after a BUY

- **WHEN** a BUY is created
- **THEN** the system attempts, in the background, to store the asset's exposure data for the current month unless it already exists
- **AND** a failure there does not affect the operation

### Requirement: INV-002 Operation Lifecycle and Balance Effect

The system SHALL apply the balance effect of an operation in the current or a
past month immediately and defer a future-month operation as pending.

#### Scenario: Current or past month BUY

- **WHEN** a BUY is created for the current month or a past month
- **THEN** the system records it as completed, decrements the account balance by the total amount, and recalculates the month snapshot

#### Scenario: Current or past month SELL

- **WHEN** a SELL is created for the current month or a past month
- **THEN** the system records it as completed, increments the account balance by the total amount, and recalculates the month snapshot

#### Scenario: Future month operation

- **WHEN** an operation is created for a future month
- **THEN** the system records it as pending without changing the balance

#### Scenario: Insufficient balance

- **WHEN** a BUY exceeds the account balance
- **THEN** the system allows it, and the balance may become negative

### Requirement: INV-003 Sell Unit Validation

The system SHALL reject a SELL whose units exceed the net units of completed
operations held for that asset in that account.

#### Scenario: Oversized sell

- **WHEN** a SELL requests more units than completed BUYs minus completed SELLs
- **THEN** the system rejects it with a 400 status that includes the available units

#### Scenario: Future month sell

- **WHEN** a SELL is created for a future month
- **THEN** the system checks it against the completed holdings at creation time

### Requirement: INV-004 Cancel an Operation

The system SHALL cancel an operation via `PATCH /api/accounts/[id]/investments`
with the operation id and the action `cancel`, reversing the balance effect of a
completed operation.

#### Scenario: Cancel a pending operation

- **WHEN** the user cancels a pending operation
- **THEN** the system marks it cancelled without changing the balance

#### Scenario: Cancel a completed operation

- **WHEN** the user cancels a completed operation
- **THEN** the system marks it cancelled, reverses its balance effect (a BUY returns its amount, a SELL removes it), and recalculates the month snapshot

#### Scenario: Already cancelled

- **WHEN** the user cancels an operation that is already cancelled
- **THEN** the system returns a 400 status

#### Scenario: Operation of another account

- **WHEN** the operation does not exist or belongs to a different account
- **THEN** the system returns a 404 status

### Requirement: INV-005 Process Pending Investments via the Daily Job

The system SHALL complete pending investments of the current month during the
daily job, once each, applying their balance effect.

#### Scenario: Apply a pending investment

- **WHEN** the daily job processes a pending investment for the current month
- **THEN** the system completes it, applies the balance effect, links it to the job run, and does not apply it twice

#### Scenario: Error isolation

- **WHEN** processing one pending investment fails
- **THEN** the system records the error on it and continues with the others

### Requirement: INV-006 View Positions

The system SHALL return aggregated positions per asset for an account via
`GET /api/accounts/[id]/investments/positions`.

#### Scenario: Read positions

- **WHEN** the user requests positions for an account
- **THEN** the system returns, per asset with positive net units, the asset details, net units (completed BUYs minus SELLs), the total invested (the sum of completed BUY amounts, which SELLs do not reduce), and the current value
- **AND** values the position with the asset's most recent stored price and returns that price and its timestamp

#### Scenario: Fully sold asset

- **WHEN** an asset's net units are zero or less
- **THEN** the system does not include it in the positions

#### Scenario: No price

- **WHEN** an asset has no stored price
- **THEN** the system returns its units and amount invested with no current value

#### Scenario: Unknown account

- **WHEN** the account does not exist
- **THEN** the system returns a 404 status

### Requirement: INV-007 List Operations

The system SHALL list an account's investment operations via
`GET /api/accounts/[id]/investments`, paginated and optionally filtered by asset.

#### Scenario: List operations

- **WHEN** the user requests the investment list for an account
- **THEN** the system returns the operations with their month and asset, ordered by month then creation date, newest first
- **AND** returns the total count and a cursor for the next page

#### Scenario: Pagination and filter

- **WHEN** the user passes a limit, a cursor, or an asset id
- **THEN** the system returns pages of at most 100 operations (30 by default), starting after the cursor, limited to that asset if given

### Requirement: INV-008 Price Preview

The system SHALL return the price an operation would use for an asset on a date
via `GET /api/accounts/[id]/investments/price-check?asset_id=&date=`.

#### Scenario: Preview a price

- **WHEN** the user requests the price of an asset for a date
- **THEN** the system synchronizes prices around that date, ignoring a failed synchronization
- **AND** returns the price on that date, or the most recent earlier price, with its timestamp

#### Scenario: Missing parameters

- **WHEN** the asset id or the date is missing, or the account id is not a number
- **THEN** the system returns a 400 status

#### Scenario: Unknown asset or no price

- **WHEN** the asset does not exist, or no price exists on or before the date
- **THEN** the system returns a 404 status
