# Authentication & Access Control Specification

## Purpose

Credential-based authentication (Auth.js / NextAuth v5, JWT sessions) for users
stored in the database with hashed passwords and a role, which protects all
pages and API routes except an explicit bypass list. Each user's personal
financial data is kept separate from other users', and administrators manage
the users.
This is a cross-cutting concern applied uniformly across the application; the
internal job endpoint is authorized separately by a Bearer secret rather than a
user session.

## Requirements

### Requirement: AUT-001 Credential Login
The system SHALL authenticate a user by comparing the submitted email and
password with the stored user record, issuing a JWT session that identifies that
user on success, via a login page at `/login`.

#### Scenario: Valid credentials
- **WHEN** a user submits the email and password of a stored user
- **THEN** the system establishes an authenticated session for that user and takes the user to the home page

#### Scenario: Email case
- **WHEN** a user submits the email of a stored user with different letter case or surrounding spaces
- **THEN** the system treats it as the same email

#### Scenario: Invalid credentials
- **WHEN** the user submits a password that does not match, or an email that no stored user has
- **THEN** the system does not establish a session
- **AND** shows "Invalid credentials" without saying which field is wrong

#### Scenario: Required fields
- **WHEN** the login form is shown
- **THEN** both the email and the password are required, and the submit button is disabled while the request is in progress

#### Scenario: Already signed in
- **WHEN** an authenticated user opens the login page
- **THEN** the system redirects to the home page

#### Scenario: Session identifies the user
- **WHEN** a request is made with a valid session
- **THEN** server code can read the id of the signed-in user from that session

#### Scenario: Missing configuration
- **WHEN** the session secret is not configured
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

### Requirement: AUT-007 Password Storage
The system SHALL store each password only as a salted, slow hash and SHALL NOT
store, log or return the password itself or its hash outside the authentication
check.

#### Scenario: Stored value
- **WHEN** a user is created with a password
- **THEN** the stored value is a salted hash and the plain password is not stored

#### Scenario: Same password, different hashes
- **WHEN** two users are created with the same password
- **THEN** their stored hashes differ

#### Scenario: Hash not exposed
- **WHEN** any API response or page is produced for a signed-in user
- **THEN** it does not contain the password or its hash

### Requirement: AUT-008 User Records and Initial Administrator
The system SHALL keep users as database records identified by a unique email,
each with a role of administrator or user. When no user exists, the system SHALL
create the first user as an administrator from the configured initial
credentials, on the first successful login with them.

#### Scenario: First login creates the administrator
- **WHEN** no user exists and a login submits the configured initial email and password
- **THEN** the system stores a user with that email in lowercase, the role administrator and a hashed password
- **AND** establishes a session for that user

#### Scenario: Initial credentials stop working
- **WHEN** at least one user exists and a login submits the configured initial credentials that do not match a stored user
- **THEN** the system does not authenticate them and creates no user

#### Scenario: Changed password replaces the configured one
- **WHEN** the stored password of the administrator differs from the configured initial password
- **THEN** only the stored password signs that user in

#### Scenario: No initial credentials configured
- **WHEN** no user exists and the initial credentials are not configured
- **THEN** every login is rejected as invalid credentials

#### Scenario: Duplicate email
- **WHEN** a user is created with an email that another user already has, ignoring letter case
- **THEN** the system rejects it and creates no user

#### Scenario: Simultaneous first logins
- **WHEN** two logins with the initial credentials arrive while no user exists
- **THEN** exactly one user is created and neither login fails with a server error

### Requirement: AUT-010 Administrator User Management
The system SHALL let an administrator list the users and create a new user with
an email, a password and a role of user or administrator, from a Users page
reached from the navigation. The system SHALL NOT expose any password or password
hash.

#### Scenario: List users
- **WHEN** an administrator opens the Users page
- **THEN** the system lists every user with email, role and creation date
- **AND** shows no password or hash

#### Scenario: Create a user
- **WHEN** an administrator submits a valid email, a password of at least 8 characters and a role
- **THEN** the system creates the user with the email in lowercase, the chosen role and a hashed password
- **AND** the new user appears in the list and can sign in with that email and password

#### Scenario: Create an administrator
- **WHEN** an administrator creates a user with the administrator role
- **THEN** that user has administrator access after signing in

#### Scenario: Duplicate email
- **WHEN** an administrator submits an email that another user already has, ignoring letter case
- **THEN** the system creates no user and returns a 409 status with a message that the email is already in use

#### Scenario: Invalid input
- **WHEN** an administrator submits an email that is not valid, a password shorter than 8 characters or longer than 128, or a role other than user or administrator
- **THEN** the system creates no user and returns a 400 status

#### Scenario: Form feedback
- **WHEN** the create form is submitting
- **THEN** its inputs and button are disabled
- **AND** an error from the system is shown in the form, and a success clears the form and refreshes the list

#### Scenario: Not an administrator
- **WHEN** a signed-in user who is not an administrator requests the user list or tries to create a user
- **THEN** the system returns a 403 status and creates nothing

### Requirement: AUT-009 Data Isolation Per User
The system SHALL keep each user's personal financial data separate: accounts and
everything attached to them (incomes, expenses, transactions, recurrent items,
investments, snapshots), month budgets and todos. A signed-in user SHALL only
read, create, change or delete records that belong to them, and every total,
series and portfolio figure SHALL be computed only from their records.

#### Scenario: Lists contain only own records
- **WHEN** a user requests a list of accounts, incomes, expenses, transactions, recurrent items, investments or todos
- **THEN** the system returns only records that belong to that user

#### Scenario: Another user's record by id
- **WHEN** a user requests, changes or deletes a record by id and that record belongs to another user
- **THEN** the system returns a 404 status, the same as for a record that does not exist
- **AND** the record is not changed

#### Scenario: Another user's account as a parent
- **WHEN** a user creates an income, expense, transaction, recurrent item, investment or todo on an account that belongs to another user
- **THEN** the system returns a 404 status for the account and creates nothing

#### Scenario: Transaction between accounts of different users
- **WHEN** a user submits a transaction or recurrent transaction whose source or destination account belongs to another user
- **THEN** the system creates nothing and returns a 404 status

#### Scenario: New records belong to the creator
- **WHEN** a user creates an account, a month budget or a todo
- **THEN** the record belongs to that user and no other user can see it

#### Scenario: Totals use own data only
- **WHEN** a user requests balances, a monthly summary, expenses by kind, an account balance series, month snapshots, portfolio positions, performance or exposure
- **THEN** the figures include only that user's records

#### Scenario: Budget per user and month
- **WHEN** two users set a budget for the same month
- **THEN** each user has their own budget and neither overwrites the other

#### Scenario: Pages show own records only
- **WHEN** a user opens a page for an account, income, expense, transaction or the list pages
- **THEN** the page shows only that user's records
- **AND** a page for another user's record shows a not-found page

#### Scenario: Favorites per user
- **WHEN** a user adds an asset to or removes it from their watchlist
- **THEN** the change affects only that user's watchlist
- **AND** the asset lists, summary and selectors show an asset as a favorite only for users who added it

#### Scenario: Shared market data
- **WHEN** any user searches or views assets, prices or asset exposure data
- **THEN** the system serves the same shared market data to every user

#### Scenario: Daily job covers every user
- **WHEN** the daily job runs
- **THEN** it processes the due items of every user, without needing a signed-in user

#### Scenario: Existing data assigned on upgrade
- **WHEN** the system is upgraded while accounts, month budgets, todos or favorite assets already exist
- **THEN** all of them belong to the first administrator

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
