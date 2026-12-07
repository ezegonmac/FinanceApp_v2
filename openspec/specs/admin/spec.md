# Administration & Debug Specification

## Purpose

Operational surface, available only to administrators, to run and inspect the daily job,
re-sync portfolio exposure data for a specific asset and period, and toggle a
debug UI mode that reveals additional table columns. This is a cross-cutting
operational concern.

## Requirements

### Requirement: ADM-001 Trigger the Daily Job

The system SHALL allow an administrator to run the daily job from the admin panel
and report its outcome.

#### Scenario: Run the job from admin

- **WHEN** the administrator triggers the daily job
- **THEN** the system runs the same daily orchestration as the scheduled endpoint and reports processed, failed, and skipped counts (and whether it had already run)

### Requirement: ADM-002 View Job Run History

The system SHALL display the history of daily job runs in the admin panel.

#### Scenario: View job runs

- **WHEN** the administrator opens the admin panel
- **THEN** the system displays past job runs with their status and counts

### Requirement: ADM-003 Debug Mode

The system SHALL provide a client-side debug mode that, when enabled, reveals
additional diagnostic columns in data tables, persisted per browser.

#### Scenario: Toggle debug mode

- **WHEN** the user enables debug mode
- **THEN** the system reveals additional diagnostic columns and remembers the setting for that browser

### Requirement: ADM-004 Admin Exposure Re-sync

The system SHALL allow an administrator to re-sync portfolio exposure data for a
specific asset and period, overwriting the existing exposure snapshot with fresh
provider data, via `POST /api/admin/exposure-resync`.

#### Scenario: Re-sync exposure

- **WHEN** the administrator triggers a re-sync for an asset and period
- **THEN** the system fetches fresh exposure data and overwrites that asset's exposure snapshot for the period

#### Scenario: Re-sync result

- **WHEN** a re-sync succeeds
- **THEN** the system replaces both the sector and country rows for that asset and period and returns the asset id, the period, and how many sector and country rows it created

#### Scenario: Provider has no data

- **WHEN** the provider returns no exposure data for the asset
- **THEN** the system returns a 502 status and leaves the existing snapshot untouched

#### Scenario: Invalid input or unknown asset

- **WHEN** the asset id is not a positive integer, or the period is not in YYYY-MM form
- **THEN** the system returns a 400 status
- **AND** returns a 404 status when the asset does not exist

### Requirement: ADM-005 Administrator-Only Access
The system SHALL allow only users with the administrator role to open the admin
and user-management pages, run the daily job from the admin panel, and call
`/api/admin/*`. The system SHALL read the role from the database on each check.

#### Scenario: Administrator access
- **WHEN** an administrator opens an admin page, runs the daily job from the admin panel or calls an admin API
- **THEN** the system allows it

#### Scenario: Non-administrator on an API
- **WHEN** a signed-in user who is not an administrator calls an admin API
- **THEN** the system returns a 403 status and performs no action

#### Scenario: Non-administrator on a page
- **WHEN** a signed-in user who is not an administrator opens an admin page
- **THEN** the system shows a not-found page

#### Scenario: Non-administrator runs the job
- **WHEN** a signed-in user who is not an administrator triggers the daily job through the admin panel action
- **THEN** the system does not run the job and reports that access is forbidden

#### Scenario: Role change applies at once
- **WHEN** a user's role changes from administrator to user while that user has a valid session
- **THEN** the next admin request by that user is refused

#### Scenario: Navigation
- **WHEN** a user who is not an administrator views the navigation
- **THEN** the Admin dropdown, with its Admin panel and Users entries, is not shown

#### Scenario: Administrator navigation
- **WHEN** an administrator views the navigation
- **THEN** an Admin dropdown separate from the Dev dropdown offers the Admin panel and the Users page
