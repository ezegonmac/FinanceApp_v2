# Tasks

## 1. Database

- [x] 1.1 Back up the database.
- [x] 1.2 Add `UserRole` and `User` to `packages/db/prisma/schema.prisma` (design
  decision 1) and create the migration with
  `npx turbo db:migrate -- --name add_user`. (Done with `prisma migrate diff` and a
  hand-placed migration file, because `migrate dev` asked to reset the database
  (an older migration was edited after it was applied locally). The migration is
  not applied yet, see 6.1.)
- [x] 1.3 Run `npx turbo db:generate` and confirm `User` is exported from
  `@repo/db`.

## 2. Password hashing (AUT-007)

- [x] 2.1 Add `apps/web/lib/password.ts` with `hashPassword` and `verifyPassword`
  using `node:crypto` scrypt, the stored format and `timingSafeEqual` from
  design decision 2.
- [x] 2.2 Tests for the helper: a hash verifies with the right password; fails
  with a wrong one; two hashes of the same password differ; a malformed stored
  value returns false instead of throwing.

## 3. Login, first administrator and session (AUT-001, AUT-008)

- [x] 3.1 In `lib/auth.ts`, replace the comparison with the environment values by
  the flow in design decision 3: normalized lookup, `verifyPassword`, creation of
  the first administrator when the table is empty, dummy verification otherwise.
- [x] 3.2 Handle simultaneous first logins: catch the unique-email error,
  re-read and verify.
- [x] 3.3 Add the `jwt` and `session` callbacks so `session.user.id` is the user
  id, and add the type augmentation.
- [x] 3.4 Add `apps/web/lib/currentUser.ts` with `requireUserId()`.
- [x] 3.5 In `lib/env.ts`, make `AUTH_USER_EMAIL` and `AUTH_USER_PASSWORD`
  optional.
- [x] 3.6 Keep the `// AUT-001` stamps and add `// AUT-007` and `// AUT-008`
  stamps where those requirements are implemented.
- [x] 3.7 Tests for `authorize` with a mocked database: stored user with right
  and wrong password, unknown email, email with different case and spaces, first
  login creating an administrator, environment credentials rejected once a user
  exists, nothing configured and no users, simultaneous first logins.

## 4. Proxy rename

- [x] 4.1 Rename `apps/web/middleware.ts` to `apps/web/proxy.ts` and its export
  to the `proxy` convention, keeping the bypass list, matcher and the AUT-002,
  AUT-003 and AUT-006 stamps.
- [x] 4.2 Confirm the `auth(...)` wrapper is accepted as the proxy export, or call
  `auth` inside an exported `proxy` function (design decision 4).
- [x] 4.3 Confirm in the dev log that the deprecation notice for `middleware` is
  gone and the proxy loads the database-backed `auth` without bundling errors.

## 5. Configuration and documentation

- [x] 5.1 Update `apps/web/.env.example` and the setup section of `README.md`:
  the two variables seed the first administrator and can be removed after the
  first login.
- [x] 5.2 Update `.kiro/steering/tech.md` and `.kiro/steering/product.md`.
- [ ] 5.3 On archive, update the Purpose of
  `openspec/specs/authentication/spec.md`, which still says "single-user,
  credential-based", so it describes stored users.

## 6. Verification

- [x] 6.1 Run `npx turbo db:deploy`, start the app and sign in with the existing
  environment credentials. Confirm one `User` row exists with role `ADMIN` and a
  `password_hash` that starts with `scrypt$`, not the password.
- [x] 6.2 Remove the two variables, restart, and confirm the same login still
  works. Confirm a wrong password and an unknown email both show "Invalid
  credentials". Confirm sign out works.
- [x] 6.3 With the variables set again and a different stored password, confirm
  the environment password no longer signs in.
- [x] 6.4 Without a session, confirm protected pages redirect to `/login`,
  protected API routes return 401, dotted paths such as `/api/accounts/1.0` still
  return 401, and `/api/internal/` still accepts the Bearer secret.
- [x] 6.5 Run `npm run test` in `apps/web`, `npx tsc --noEmit` in `apps/web`
  (error count not higher than before this change) and
  `openspec validate --specs --strict`.
- [x] 6.6 Confirm AUT-007 is no longer listed in `docs/product-backlog.md`.
