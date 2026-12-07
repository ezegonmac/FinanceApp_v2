# Tasks

## 1. Role check (ADM-005)

- [x] 1.1 In `apps/web/lib/currentUser.ts`, add `getCurrentUser()`, `isAdmin()`
  and `denyUnlessAdmin()` (design decision 1).
- [x] 1.2 Tests with a mocked session and database: administrator allowed, user
  refused, no session refused, deleted user refused, role read from the database
  and not from the session.

## 2. Guard the existing admin surfaces (ADM-005)

- [x] 2.1 `app/admin/page.tsx`: call `notFound()` for non-administrators.
- [x] 2.2 `app/admin/actions.ts`: return `{ ok: false, message: "Forbidden" }`
  before running the job for non-administrators.
- [x] 2.3 `app/api/admin/exposure-resync/route.ts`: `denyUnlessAdmin()` first.
- [x] 2.4 Tests: the exposure re-sync route returns 403 for a non-administrator
  and still behaves as before for an administrator (extend the existing tests
  without changing their expectations).

## 3. Users API (AUT-010)

- [x] 3.1 Add `app/api/admin/users/route.ts` with `GET`, `POST` and `OPTIONS`
  as in design decision 3, with the route conventions from the steering docs.
- [x] 3.2 Tests: list without hashes, create a user (lowercase email, hashed
  password, chosen role), duplicate email ignoring case gives 409, invalid
  email, short and long password and bad role give 400, non-administrator gives
  403 for both methods.

## 4. Users page and navigation (AUT-010, ADM-005)

- [x] 4.1 Add `app/admin/users/page.tsx`, `components/users/UsersTable.tsx` and
  `components/users/AddUserForm.tsx` (design decision 4).
- [x] 4.2 `app/layout.tsx` passes `isAdmin` to `NavLinks`. In `NavLinks`, add an
  "Admin" dropdown (Admin, Users) shown only to administrators, and remove Admin
  from the Dev dropdown (design decision 5).
- [x] 4.3 Add `// AUT-010` and `// ADM-005` stamps next to the code that
  implements each requirement.

## 5. Documentation

- [x] 5.1 Update `docs/user-guide.md` if it describes the admin menu, and
  `.kiro/steering/structure.md` for the new `admin/users` route and
  `components/users` folder.
- [ ] 5.2 On archive, update the Purpose of `openspec/specs/admin/spec.md`,
  which says "for the single user".
- [x] 5.3 Remove AUT-010 from `docs/product-backlog.md` and add the remaining
  ideas (change roles, reset passwords, deactivate users, last-administrator
  rule, invite link) under "Ideas without an ID yet".

## 6. Verification

- [x] 6.1 As the administrator: open Users, create a user and an administrator,
  see both in the list, sign in as each.
- [x] 6.2 As the non-administrator user: `/admin` and `/admin/users` show
  not-found, `POST /api/admin/exposure-resync` and `/api/admin/users` return 403,
  the Admin dropdown is not in the navigation, and the daily job
  action is refused.
- [x] 6.3 In the database, confirm the new users' `password_hash` starts with
  `scrypt$`.
- [x] 6.4 Delete the test users created in 6.1, with a database backup taken
  first.
- [x] 6.5 Run `npm run test` and `npx tsc --noEmit` in `apps/web` (error count
  not higher than before this change) and `openspec validate --specs --strict`.
