# Market Data & Assets Specification

## Purpose

Catalogs tracked financial products (funds, ETFs, ETPs, stocks, crypto) and
maintains their historical price data from an external provider (Yahoo Finance).
Asset identity is de-duplicated by ISIN, with provider-specific symbols stored
separately. Provides asset search, timeframe price queries with on-demand
synchronization, asset comparison, sparklines, transaction markers on price
charts, and a watchlist of favorite assets.

## Requirements

### Requirement: MKT-001 Asset Catalog and Provider Mapping

The system SHALL track assets de-duplicated by ISIN and then by provider symbol,
store provider symbols in separate mappings, and list tracked assets with their
mappings, via `POST` and `GET /api/financial-products/assets`.

#### Scenario: New asset

- **WHEN** a new asset with an unused ISIN and provider symbol is tracked
- **THEN** the system creates the asset and its provider mapping

#### Scenario: Existing ISIN

- **WHEN** a tracked asset's ISIN already exists
- **THEN** the system returns the existing asset instead of creating a duplicate
- **AND** adds the provider mapping if the asset has no Yahoo mapping yet

#### Scenario: Existing provider symbol

- **WHEN** the provider symbol is already mapped to an asset
- **THEN** the system returns that existing asset

#### Scenario: Invalid asset data

- **WHEN** the ticker, name, asset type (FUND, ETF, ETP, STOCK or CRYPTO), price frequency (DAILY or INTRADAY), three-letter currency, or provider symbol is missing or invalid
- **THEN** the system returns a 400 status with error details

#### Scenario: List tracked assets

- **WHEN** the user requests the tracked assets
- **THEN** the system returns all assets with their provider mappings, ordered by name

### Requirement: MKT-002 Price History and Synchronization

The system SHALL store historical prices with a granularity, track which ranges
have been synchronized, and fetch only missing ranges from the provider.

#### Scenario: Fetch missing ranges

- **WHEN** prices are requested for a range not fully covered
- **THEN** the system fetches only the missing sub-ranges and stores them

#### Scenario: Idempotent coverage

- **WHEN** a range has already been synchronized
- **THEN** the system does not fetch it again, even if it contains non-trading days with no price rows

### Requirement: MKT-003 Asset Search

The system SHALL search the provider for trackable assets via
`GET /api/financial-products/search?q=`.

#### Scenario: Search

- **WHEN** the user searches for an asset
- **THEN** the system returns each matching provider result with its ticker, name, asset type, exchange and currency
- **AND** only includes results from the provider's own listings whose type is stock, ETF, mutual fund, cryptocurrency or ETP

#### Scenario: Invalid query

- **WHEN** the search text is missing, empty, or longer than 200 characters
- **THEN** the system returns a 400 status with error details

#### Scenario: Provider failure

- **WHEN** the provider search fails
- **THEN** the system returns a 502 status

#### Scenario: Tracking a search result

- **WHEN** the user tracks a search result
- **THEN** the system creates the asset with the result's ticker, name, type and currency, using USD when the provider gave no currency, and a price frequency derived from the asset type

### Requirement: MKT-004 Timeframe and Custom Range Price Queries

The system SHALL return an asset's prices for a preset timeframe or a custom date
range via `GET /api/financial-products/prices`, synchronizing missing data first.

#### Scenario: Timeframe query

- **WHEN** the user requests prices for a timeframe (TODAY, 1W, 1M, 3M, 6M, 1Y, 5Y or ALL)
- **THEN** the system synchronizes missing data and returns timestamped prices in ascending order

#### Scenario: Granularity by timeframe

- **WHEN** a timeframe is requested for an asset
- **THEN** the system uses 15-minute prices for TODAY, hourly for 1W, daily for 1M through 1Y, and weekly for 5Y and ALL
- **AND** uses daily prices instead for assets that publish one price per day

#### Scenario: Custom range

- **WHEN** the user requests a custom start and end date
- **THEN** the system picks hourly granularity for spans up to 7 days, daily up to 365 days, and weekly beyond
- **AND** uses daily instead of hourly for assets that publish one price per day

#### Scenario: Full history

- **WHEN** the ALL timeframe is requested
- **THEN** the system starts from the provider's first trade date for the asset when it is known

#### Scenario: Provider sync failure

- **WHEN** synchronization fails
- **THEN** the system returns the cached prices it already has
- **AND** returns a 502 status only when no cached prices exist

#### Scenario: Invalid parameters

- **WHEN** neither a timeframe nor both dates are given, or both a timeframe and a date range are given, or the start date is not before the end date
- **THEN** the system returns a 400 status with error details

#### Scenario: Unknown asset or missing mapping

- **WHEN** the asset does not exist or has no Yahoo provider mapping
- **THEN** the system returns a 404 status

### Requirement: MKT-005 Asset Comparison

The system SHALL compare the normalized performance of 2 to 5 assets over a
preset timeframe or custom range via `GET /api/financial-products/compare`.

#### Scenario: Compare assets

- **WHEN** the user compares 2 to 5 assets over a timeframe (1W, 1M, 3M, 6M, 1Y, 5Y or ALL) or a custom range
- **THEN** the system returns one series per asset with its name, ticker, color, data points and period return, plus the effective start date and the timeframe (CUSTOM for a date range)

#### Scenario: Common start date

- **WHEN** the assets' price histories begin on different dates
- **THEN** the system starts every series at the latest first available date

#### Scenario: Normalization

- **WHEN** a series is normalized
- **THEN** each value is the percent change from the series' first price, rounded to two decimals, and the first value is 0
- **AND** the period return is the last value

#### Scenario: Aligned timestamps

- **WHEN** assets have prices on different timestamps
- **THEN** every series contains the union of all timestamps, carrying forward the last known value, and the first known value before a series has data

#### Scenario: Invalid selection

- **WHEN** fewer than 2 or more than 5 asset ids are given, ids are duplicated, no timeframe or range is given, or the start date is not before the end date
- **THEN** the system returns a 400 status

#### Scenario: Unknown asset or missing mapping

- **WHEN** an asset does not exist or has no Yahoo provider mapping
- **THEN** the system returns a 404 status

#### Scenario: Synchronization failure

- **WHEN** price synchronization fails for one or more assets
- **THEN** the system returns a 502 status listing the failed assets

#### Scenario: Insufficient data

- **WHEN** an asset has no prices in the window, fewer than two prices after the common start date, or a zero first price
- **THEN** the system returns a 422 status identifying the affected assets

### Requirement: MKT-006 Sparklines

The system SHALL return compact one-month price trends for several assets in one
request via `GET /api/financial-products/assets/sparklines?assetIds=`.

#### Scenario: Batch sparklines

- **WHEN** sparklines are requested for a list of asset ids
- **THEN** the system returns, for each requested asset, its daily prices for the last month as percent change from the first price

#### Scenario: Missing data

- **WHEN** an asset has no daily prices in the window
- **THEN** the system returns an empty list of points for it, which the client renders as a flat line

#### Scenario: Synchronization failure

- **WHEN** synchronizing an asset fails
- **THEN** the system serves whatever cached prices exist and does not fail the request

#### Scenario: Invalid ids

- **WHEN** an asset id is not a positive integer
- **THEN** the system returns a 400 status

### Requirement: MKT-007 Contribution Markers on Price Charts

The system SHALL provide an asset's completed buy and sell operations for a
timeframe via `GET /api/financial-products/assets/[id]/investments` and overlay
them as markers on the asset's price chart.

#### Scenario: Marker data

- **WHEN** markers are requested for an asset and a timeframe or custom range
- **THEN** the system returns its completed operations (pending and cancelled excluded) within the window, ordered by date, with type, units, unit price, total amount, description and chart date

#### Scenario: Chart date

- **WHEN** an operation's execution date falls inside the operation's own month
- **THEN** the system uses it as the chart date
- **AND** otherwise uses the first day of that month, or the creation date when there is no execution date

#### Scenario: Unknown asset

- **WHEN** the asset does not exist
- **THEN** the system returns a 404 status

#### Scenario: Marker placement

- **WHEN** markers are displayed on the chart
- **THEN** each single marker is placed at its operation's unit price and buys, sells and any unrecognized type are styled differently

#### Scenario: Grouping

- **WHEN** markers fall within 20 pixels of each other on the chart
- **THEN** the chart merges them into one group marker showing the number of operations, their total amount, and the buy and sell counts

#### Scenario: Show or hide markers

- **WHEN** the asset has operations in view
- **THEN** the chart offers a checkbox to show or hide the markers, shown by default

#### Scenario: Marker details

- **WHEN** the user selects a marker or group
- **THEN** the chart shows the operation's type, date, unit price and total amount, or the list of operations in the group

### Requirement: MKT-009 Untrack an Asset

The system SHALL remove a tracked asset via `DELETE /api/financial-products/assets/[id]`,
removing its prices, provider mappings, sync ranges and exposure snapshots with it.

#### Scenario: Untrack an asset

- **WHEN** the user removes a tracked asset
- **THEN** the system deletes it and its stored prices, provider mappings, sync ranges and exposure snapshots and returns a 204 status

#### Scenario: Unknown or invalid id

- **WHEN** the id is not a number or no asset has it
- **THEN** the system returns a 400 or 404 status respectively without deleting anything

### Requirement: MKT-010 Watchlist

The system SHALL let the user mark assets as favorites and list the favorites with
their latest price and daily change.

#### Scenario: Toggle a favorite

- **WHEN** the user toggles an asset's favorite flag via `PATCH /api/financial-products/assets/[id]/favorite`
- **THEN** the system flips the flag and returns the updated asset, or a 404 status for an unknown asset and a 400 status for an invalid id

#### Scenario: Watchlist summary

- **WHEN** the user requests `GET /api/financial-products/assets/summary`
- **THEN** the system returns the favorite assets ordered by name, each with its latest daily price, that price's timestamp, and the daily change as an amount and a percent

#### Scenario: Daily change not available

- **WHEN** a favorite has fewer than two daily prices, or its previous price is zero
- **THEN** the system returns no daily change for it

#### Scenario: Default selection

- **WHEN** the user opens the financial products page without a selected asset
- **THEN** the page selects the first favorite by name, if any

### Requirement: MKT-011 Asset Position Summary

The system SHALL return an asset's aggregated position across all accounts via
`GET /api/financial-products/assets/[id]/position`.

#### Scenario: Read the position

- **WHEN** the user requests an asset's position
- **THEN** the system returns the net units (completed buys minus sells), the total invested (completed buys), the latest price with its timestamp, and the current value as net units times the latest price

#### Scenario: No price

- **WHEN** the asset has no stored price
- **THEN** the system returns no latest price and no current value

#### Scenario: Invalid id

- **WHEN** the asset id is not a number
- **THEN** the system returns a 400 status

### Requirement: MKT-012 Asset Exposure Read

The system SHALL return an asset's sector and country exposure for the current
month via `GET /api/financial-products/assets/[id]/exposure`.

#### Scenario: Read exposure

- **WHEN** the user requests an asset's exposure
- **THEN** the system returns its sector and country categories for the current Madrid month, each with its display name and percentage, largest first

#### Scenario: Unknown or invalid id

- **WHEN** the id is not a number or no asset has it
- **THEN** the system returns a 400 or 404 status respectively
