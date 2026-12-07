# Proposal

## Why

`add-user-accounts` stores users in the database with a role, but the only way
to get a user is the first login with the environment credentials. There is no
way to see the users or add another one, and the role is not used anywhere.

The admin panel also has no access check of its own. `app/admin/page.tsx`, the
server action in `app/admin/actions.ts` and `POST /api/admin/exposure-resync`
rely only on the login check in `proxy.ts`. Once a second user exists, that user
could run the daily job or re-sync exposure data. Next.js documents that server
actions are not covered by a proxy matcher, so each one needs its own check.

## What Changes

- An administrator can open a Users page from the navbar, see the list of users
  and create a new user with an email, a password and a role (`USER` or
  `ADMIN`). This is backlog item AUT-010, reduced to listing and creating.
- The admin page, the "run daily job" server action and `/api/admin/*` require
  the administrator role. A signed-in user who is not an administrator gets a
  403 from the API and a not-found page for the pages. This is a new
  requirement, ADM-005.
- The role is read from the database on every check, not from the session
  token, so a role change applies immediately.
- The navbar gets a separate "Admin" dropdown, shown only to administrators,
  with the Admin panel and Users entries. The existing "Dev" dropdown keeps
  Playground and Months, and the Admin entry moves out of it.
- Passwords entered by the administrator are stored hashed with the existing
  helper. No response or page contains a password or hash.

## Capabilities

### New Capabilities

<!-- None. Both capabilities already exist. -->

### Modified Capabilities

- `authentication`: adds AUT-010 (administrator user management).
- `admin`: adds ADM-005 (administrator-only access).

## Impact

- **Affected code:** `apps/web/lib/currentUser.ts` (role lookup and admin
  guard), `apps/web/app/admin/page.tsx`, `apps/web/app/admin/actions.ts`,
  `apps/web/app/api/admin/exposure-resync/route.ts`,
  `apps/web/components/NavLinks.tsx`, `apps/web/app/layout.tsx`, and new files
  for the Users page, its table and form, and `GET` and `POST`
  `/api/admin/users`.
- **Database:** none. The `User` table and `role` column already exist.
- **Dependencies:** none.
- **Behavior change:** after this change, only administrators can reach the
  admin page and `/api/admin/*`. With the current single administrator nothing
  changes for you.

## Risk to decide before use

Business data is not yet separated per user (AUT-009). Until it is, any user
created here sees every account and transaction. Recommended order: implement
AUT-009 before creating a second user in a real database. This change can be
built and tested first, because the ADM-005 checks protect the admin pages
either way.

## Out of scope

Changing a user's role, resetting a password, deactivating or deleting a user,
the last-administrator rule (it only matters once roles can be changed or users
removed), an invite link, email delivery, a password change by the user, an audit
log and login rate limiting. They are kept in the backlog.

## Requirement IDs

- AUT-010 moves from the backlog into this change.
- ADM-005 is new in this change.
