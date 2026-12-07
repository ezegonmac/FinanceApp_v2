## ADDED Requirements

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
