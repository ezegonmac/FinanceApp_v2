## ADDED Requirements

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
