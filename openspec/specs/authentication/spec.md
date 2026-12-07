# Authentication & Access Control Specification

## Purpose

Single-user, credential-based authentication (Auth.js / NextAuth v5, JWT
sessions) that protects all pages and API routes except an explicit bypass list.
This is a cross-cutting concern applied uniformly across the application; the
internal job endpoint is authorized separately by a Bearer secret rather than a
user session.

## Requirements

### Requirement: AUT-001 Credential Login

The system SHALL authenticate a single user by comparing the submitted email and
password with the configured credentials, issuing a JWT session on success, via a
login page at `/login`.

#### Scenario: Valid credentials

- **WHEN** the user submits an email and password matching the configured values
- **THEN** the system establishes an authenticated session and takes the user to the home page

#### Scenario: Invalid credentials

- **WHEN** the user submits credentials that do not match
- **THEN** the system does not establish a session
- **AND** shows "Invalid credentials" without saying which field is wrong

#### Scenario: Required fields

- **WHEN** the login form is shown
- **THEN** both the email and the password are required, and the submit button is disabled while the request is in progress

#### Scenario: Already signed in

- **WHEN** an authenticated user opens the login page
- **THEN** the system redirects to the home page

#### Scenario: Missing configuration

- **WHEN** the session secret, the user email (which must be a valid email address) or the user password is not configured
- **THEN** the authentication settings fail validation with a message naming the setting, and sign-in cannot work

### Requirement: AUT-002 Route Protection

The system SHALL require authentication for pages and API routes, returning a 401
for unauthenticated API requests and redirecting unauthenticated page requests to
the login page.

#### Scenario: Unauthenticated API request

- **WHEN** an unauthenticated request is made to a protected API route
- **THEN** the system returns a 401 status with an "Unauthorized" error body

#### Scenario: Unauthenticated page request

- **WHEN** an unauthenticated request is made to a protected page
- **THEN** the system redirects to the login page

### Requirement: AUT-003 Access Bypass List

The system SHALL exempt from session authentication the login page, the auth
endpoints, the internal job endpoints, Next.js internal paths, and any path that
contains a dot, which it treats as a static asset.

#### Scenario: Bypassed paths

- **WHEN** a request targets the login page, a path starting with `/api/auth`, `/api/internal/` or `/_next`, or any path containing a dot
- **THEN** the system does not require a user session for that request

### Requirement: AUT-004 Internal Job Authorization

The system SHALL authorize internal job endpoints with a Bearer secret instead of
a user session.

#### Scenario: Internal endpoint with Bearer secret

- **WHEN** a request to an internal job endpoint presents the correct Bearer secret
- **THEN** the system authorizes it regardless of session state

#### Scenario: Secret not configured

- **WHEN** no secret is configured for the internal endpoints
- **THEN** the system rejects every request to them with a 401 status

### Requirement: AUT-005 Sign Out

The system SHALL let an authenticated user end the session from the top
navigation.

#### Scenario: Sign out

- **WHEN** the user presses the sign-out button in the navigation
- **THEN** the system ends the session and redirects to the login page
