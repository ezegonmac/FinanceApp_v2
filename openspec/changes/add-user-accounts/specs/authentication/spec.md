## MODIFIED Requirements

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

## ADDED Requirements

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
