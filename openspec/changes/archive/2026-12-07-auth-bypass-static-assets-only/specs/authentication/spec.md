## MODIFIED Requirements

### Requirement: AUT-003 Access Bypass List

The system SHALL exempt from session authentication only the login page, the auth
endpoints, the internal job endpoints, Next.js internal paths, and static assets
served from the public folder. A static asset is an image file at the root of the
public folder or under `/icons/`. No API path SHALL be treated as a static asset.

#### Scenario: Bypassed paths

- **WHEN** a request targets the login page, a path starting with `/api/auth`, `/api/internal/` or `/_next`, or a static asset
- **THEN** the system does not require a user session for that request

#### Scenario: Static asset without a session

- **WHEN** an unauthenticated request targets a public image such as `/globe.svg` or `/icons/bbva.png`
- **THEN** the system serves it

## ADDED Requirements

### Requirement: AUT-006 Dotted Paths Require Authentication

The system SHALL require authentication for any path that contains a dot but is
not a static asset, including ids that contain a dot.

#### Scenario: Dotted id on an API route

- **WHEN** an unauthenticated request targets `/api/accounts/1.0` or `/api/accounts/1.0/expenses`
- **THEN** the system returns a 401 status

#### Scenario: Dotted id on a page

- **WHEN** an unauthenticated request targets `/accounts/1.0`
- **THEN** the system redirects to the login page

#### Scenario: Asset extension on a page route

- **WHEN** an unauthenticated request targets `/accounts/1.svg`
- **THEN** the system redirects to the login page
