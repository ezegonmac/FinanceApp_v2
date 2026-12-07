# Proposal

## Why

The application has one login, defined by two environment variables
(`AUTH_USER_EMAIL`, `AUTH_USER_PASSWORD`). `apps/web/lib/auth.ts` compares the
submitted password with the configured value as plain text and returns a
hard-coded user id (`"1"`). There is no user record in the database, so nothing
can be owned by a user. Supporting more than one user starts here: users must
exist as data, with hashed passwords and a role, before any other table can
point to an owner or an administrator can manage other users.

This is the first step toward multi-user support. The remaining steps are kept
in the backlog (see Out of scope).

## What Changes

- Add a `User` table with a unique email, a password hash and a role
  (`ADMIN` or `USER`).
- The login checks the submitted credentials against the stored users. Passwords
  are stored as salted hashes, never as plain text. This resolves backlog item
  AUT-007.
- The first administrator is created from the existing environment variables:
  when no user exists and the submitted credentials match
  `AUTH_USER_EMAIL` and `AUTH_USER_PASSWORD`, the system creates that user as an
  `ADMIN` with a hashed password and signs them in. From then on the environment
  credentials no longer authenticate anyone, so changing the stored password
  really replaces the old one. There is no creation script.
- The session carries the id of the signed-in user, replacing the hard-coded
  `"1"`, and server code has one helper to read it.
- Rename `apps/web/middleware.ts` to `apps/web/proxy.ts`. Next.js 16 deprecates
  the `middleware` file name and runs `proxy` on the Node.js runtime, which lets
  the login use the database and `node:crypto` without splitting the auth
  configuration.
- No change is needed on existing installs: the same environment variables keep
  working, because the first successful login creates the administrator.

## Capabilities

### New Capabilities

<!-- None. This change modifies the existing authentication capability. -->

### Modified Capabilities

- `authentication`: AUT-001 checks credentials against stored users and the
  missing-configuration scenario changes. AUT-007 (password storage) and AUT-008
  (user records and the initial administrator) are added.

## Impact

- **Affected code:** `apps/web/lib/auth.ts`, `apps/web/lib/env.ts`,
  `apps/web/middleware.ts` (renamed to `proxy.ts`), and a new `User` model and
  migration in `packages/db`.
- **Configuration:** `AUTH_USER_EMAIL` and `AUTH_USER_PASSWORD` keep their names
  but now only seed the first administrator. `apps/web/.env.example`,
  `README.md` (setup section), `.kiro/steering/tech.md` and
  `.kiro/steering/product.md` describe them as the login credentials and must be
  updated.
- **Database:** one new table and one enum. No existing table changes and no data
  migration.
- **Dependencies:** none. Hashing uses `node:crypto` (scrypt).
- **No change to business data, API routes or the daily job.**

## Out of scope

- Ownership of accounts and other business data, and per-user queries (AUT-009).
- Creating and managing users from the application, and restricting the admin
  panel and `/api/admin` routes to administrators (AUT-010). Until AUT-010 exists
  there is only one user, so those pages are not exposed to anyone else, but the
  two items must land before a second user can be created.
- Running the daily job once per user (JOB-007).
- A signup page, email verification, password reset, login rate limiting and
  account deletion.

## Requirement IDs

- AUT-001 is modified in place.
- AUT-007 moves from the backlog (where it was a defect) into this change as a
  requirement.
- AUT-008 is new in this change.
- AUT-009, AUT-010 and JOB-007 are kept in the backlog as Planned.
