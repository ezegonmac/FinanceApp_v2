# Portfolio Analytics Specification

## Purpose

Derives read-only, cross-account insight from investment positions and prices:
portfolio performance (gains/losses, returns, value over time) and exposure
(sector and country look-through with coverage). The area owns no write path of
its own except persisting exposure snapshots.

## Requirements

### Requirement: PFA-001 Portfolio Performance Summary

The system SHALL return a cross-account performance summary via
`GET /api/investments/performance`, with per-position cost, value, gain/loss and
weight, portfolio totals, daily change and a time-weighted return.

#### Scenario: Scope

- **WHEN** performance is requested
- **THEN** the system uses only completed operations that have an execution date, across all accounts
- **AND** returns one position per asset with positive net units

#### Scenario: Position metrics

- **WHEN** a position is calculated
- **THEN** its cost basis follows the average cost method in execution order, so each SELL removes units at the average cost at that time
- **AND** its current value is the net units times the asset's latest stored price
- **AND** its unrealized gain/loss is the value minus the cost basis, also as a percent of the cost basis
- **AND** its weight is its share of the total current value

#### Scenario: Portfolio totals

- **WHEN** the summary is calculated
- **THEN** it returns the total invested, total current value, total gain/loss as an amount and a percent, and the daily change as an amount and a percent with the previous value

#### Scenario: Daily change

- **WHEN** an asset has at least two stored prices
- **THEN** its daily change compares the latest price with the one before it
- **AND** an asset with only one stored price contributes no daily change

#### Scenario: Position without a price

- **WHEN** a position's asset has no stored price
- **THEN** the system returns the position with zero price, value, weight and gain/loss
- **AND** counts its cost basis in the total invested but adds nothing to the total current value

#### Scenario: Time-weighted return

- **WHEN** the summary is calculated
- **THEN** it includes a time-weighted return as a percent, chaining the returns of the periods between buys and sells
- **AND** values the portfolio before each operation using the current prices of the assets held at that time

#### Scenario: No active positions

- **WHEN** there are no positions with positive net units
- **THEN** the system returns a zeroed summary and no positions

#### Scenario: Price freshness

- **WHEN** a position is returned
- **THEN** it includes the timestamp of the latest price, and the positions table flags a price older than 24 hours

### Requirement: PFA-002 Portfolio Value History

The system SHALL return the portfolio value over time with a cumulative invested
baseline for a timeframe via `GET /api/investments/performance/history`.

#### Scenario: Value history

- **WHEN** the user requests the history for a timeframe of 1M, 3M, 6M, 1Y, YTD or ALL
- **THEN** the system returns one point per day with the portfolio value and the total invested (the cumulative cost basis)
- **AND** an omitted or unrecognized timeframe is treated as 1Y

#### Scenario: Daily positions and prices

- **WHEN** the series is built
- **THEN** operations earlier than the start date are applied first, and an operation counts from the end of its own day
- **AND** a day without a price uses the last known price, and the series starts at the first day with a known price

#### Scenario: Range

- **WHEN** the series is built for a timeframe
- **THEN** it starts at the timeframe's start date, which for ALL is the earliest operation
- **AND** starts later, at the first available daily price in the window, if that date is after the start date

#### Scenario: No operations

- **WHEN** there are no completed operations with an execution date
- **THEN** the system returns an empty series

### Requirement: PFA-003 Per-Asset Performance

The system SHALL return the performance of a single asset's position over time
via `GET /api/investments/performance/asset/[assetId]`.

#### Scenario: Per-asset performance

- **WHEN** the user requests an asset's performance for a timeframe
- **THEN** the system synchronizes the asset's daily prices for the window, ignoring a failed synchronization
- **AND** returns a summary (net units, cost basis, average cost, current price, value, gain/loss and daily change), the position value and cost basis per day, the operations with date, type, units and amount, and the timeframe

#### Scenario: Prices in the window

- **WHEN** the summary is calculated
- **THEN** the current price is the last daily price in the window and the daily change uses the last two

#### Scenario: Invalid or unknown asset

- **WHEN** the asset id is not a positive number
- **THEN** the system returns a 400 status
- **AND** returns a 404 status when the asset does not exist

### Requirement: PFA-004 Portfolio Exposure

The system SHALL return sector or country exposure of the current positions,
weighted by value, with a coverage percentage, via `GET /api/investments/exposure`.

#### Scenario: Exposure by category

- **WHEN** the user requests exposure for a type (SECTOR or COUNTRY), optionally a period (YYYY-MM, default the current Madrid month) and an account
- **THEN** the system values the current net positions with each asset's latest price, leaving out assets without a price
- **AND** weights each asset's stored percentages for that period and type by its share of the total value
- **AND** returns each category's name, percentage, value and number of contributing assets, largest first

#### Scenario: Coverage

- **WHEN** exposure is returned
- **THEN** the coverage percentage is the share of the total value held in assets that have stored exposure for that period and type
- **AND** the response includes the uncovered value, the total value, and each position with its value, share and whether it has coverage

#### Scenario: Unclassified remainder

- **WHEN** the covered share exceeds the sum of the category percentages by more than 0.01
- **THEN** the exposure page shows the difference as an "Other / Unclassified" category

#### Scenario: Invalid parameters

- **WHEN** the type is missing or invalid, or the period is not in YYYY-MM form
- **THEN** the system returns a 400 status

#### Scenario: No positions

- **WHEN** there are no positions with positive net units
- **THEN** the system returns empty data with zero coverage

### Requirement: PFA-005 Monthly Exposure Synchronization

The system SHALL store each held asset's exposure data once per month during the
daily job, normalizing provider labels to canonical categories.

#### Scenario: Monthly sync

- **WHEN** the daily job runs
- **THEN** the system stores sector and country percentages for each asset with positive net units that has none yet for the current month
- **AND** a stock gets its own sector and country at 100%, while a fund, ETF or ETP gets its provider sector weightings and no country breakdown

#### Scenario: Normalization

- **WHEN** a provider label has no mapping yet
- **THEN** the system creates a canonical category from it (lowercase, hyphenated key) and maps the label to it

#### Scenario: Provider has no data

- **WHEN** the provider has no exposure data for an asset
- **THEN** the system skips it and tries again on the next run

#### Scenario: Failure for one asset

- **WHEN** fetching or storing the exposure of one asset fails
- **THEN** the system counts it as failed and continues with the other assets
