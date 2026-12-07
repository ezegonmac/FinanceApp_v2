# Design

## Context

Observed in the code:

- `apps/web/lib/auth.ts` configures Auth.js (NextAuth v5) with a Credentials
  provider and JWT sessions. `authorize` compares the email and password with
  `env.AUTH_USER_EMAIL` and `env.AUTH_USER_PASSWORD` using `===` and returns
  `{ id: "1", ... }`.
- `apps/web/lib/env.ts` validates `AUTH_SECRET`, `AUTH_USER_EMAIL` and
  `AUTH_USER_PASSWORD` when the module loads.
- `apps/web/middleware.ts` imports `auth` from `lib/auth.ts` and wraps its
  handler with it. Dev logs already print a `proxy.ts` timing for requests.
- Next.js 16 deprecates the `middleware` file name in favor of `proxy`, which
  runs on the Node.js runtime by default (Next.js docs, "Proxy" file convention,
  version history: v16.0.0).
- `packages/db` has no user model. Its Prisma client uses the MariaDB adapter.

## Goals / Non-goals

Goals: users exist as data with a role, passwords are hashed, the session
carries a real user id, and the existing environment credentials create the first
administrator without any extra step.

Non-goals: owning business data (AUT-009), managing users and protecting admin
pages by role (AUT-010), the per-user daily job (JOB-007), signup, password
reset, login rate limiting.

## Decisions

### 1. `User` model

```
enum UserRole {
  ADMIN
  USER
}

model User {
  id            Int      @id @default(autoincrement())
  email         String   @unique
  password_hash String
  role          UserRole @default(USER)
  created_at    DateTime @default(now())
  updated_at    DateTime @updatedAt
}
```

- `Int` autoincrement matches every other model in the schema.
- The email is stored trimmed and in lowercase, and login applies the same
  normalization. This gives case-insensitive uniqueness without relying on
  database collation.
- The role column is added now so the first user can be an administrator.
  Nothing reads the role in this change. AUT-010 uses it.
- No `name` column: the session currently uses the fixed name "Owner" and nothing
  else reads it.

### 2. Password hashing with `node:crypto` scrypt

- Stored format: `scrypt$<N>$<r>$<p>$<salt base64>$<hash base64>`, with a random
  16-byte salt and a 64-byte derived key. Parameters start at N=16384, r=8, p=1
  (the Node defaults).
- Verification reads the parameters from the stored string and compares with
  `timingSafeEqual`. Storing the parameters lets them be raised later without
  invalidating existing hashes.
- When the email is unknown, `authorize` still runs one scrypt verification
  against a fixed dummy hash, so response time does not reveal whether an email
  exists.

Alternatives considered:

| Option | Why not |
|---|---|
| `bcrypt` or `argon2` package | New runtime dependency (the common argon2 and bcrypt packages use native builds) for no practical gain at this scale. |
| `bcryptjs` | Pure JavaScript and slower; still a new dependency. |
| Keep plain text | Does not resolve AUT-007. |

The helper lives in `apps/web/lib/password.ts` with `hashPassword` and
`verifyPassword`.

### 3. First administrator from the environment credentials

`authorize` works in this order:

1. Normalize the email and look the user up.
2. If found, `verifyPassword` against the stored hash.
3. If not found and **no user exists at all** and `AUTH_USER_EMAIL` and
   `AUTH_USER_PASSWORD` are set and match the submitted values: create the user
   with role `ADMIN` and a hash of the submitted password, then return it.
4. Otherwise run the dummy verification and return null.

Why this shape:

- **No creation script and no new dev dependency.** The previous draft of this
  change used a TypeScript script and needed `tsx`. This drops both.
- **No lockout at deploy.** Existing installs keep working with the variables
  they already have.
- **Environment credentials are a seed, not a permanent login.** Step 3 only
  runs while the table is empty. After the first login the environment password
  can be removed from the configuration, and changing the stored password makes
  the old one stop working. Without this rule the plain-text password in the
  environment would stay a second way in.
- **Concurrent first logins.** The create step catches the unique-email error,
  re-reads the user and verifies the password against the stored hash, so one row
  exists and neither request errors.
- The comparison with the environment values uses `timingSafeEqual` on equal
  length digests.

Alternative considered: a seed or CLI step run during deployment. It adds a
manual step, a TypeScript runner and a lockout window, for no benefit here.

### 4. Rename `middleware.ts` to `proxy.ts`

- Rename the file and its exported function to the `proxy` convention. The
  bypass list, 401 behavior, redirect behavior and matcher are unchanged. The
  existing `// AUT-002`, `AUT-003` and `AUT-006` stamps move with it.
- The proxy runs on the Node.js runtime, so it can import the database-backed
  `auth` directly. The earlier plan to split the auth configuration into an
  edge-safe part is dropped.
- To verify during implementation: that `export default auth(...)` is accepted as
  the proxy export, since the docs show named `proxy` functions and a default
  export. If it is not, export `proxy` explicitly and call `auth` inside it.
- The Next.js docs warn that Server Functions are not separate routes in the
  proxy chain, so a matcher can silently skip them. `apps/web/app/admin/actions.ts`
  is a server action and `app/admin/page.tsx` and `app/api/admin/*` have no
  session check of their own. That is handled by AUT-010.

### 5. Session carries the user id

- `jwt` callback: on sign-in, copy the user id into `token.sub`.
- `session` callback: set `session.user.id = token.sub`, with a type
  augmentation so `session.user.id` is typed as a string.
- `apps/web/lib/currentUser.ts`: `requireUserId()` calls `auth()`, returns the
  numeric id, and throws when there is no session. Only a test uses it in this
  change. AUT-009 will use it to scope queries.

### 6. Configuration

- `AUTH_USER_EMAIL` and `AUTH_USER_PASSWORD` stay in `lib/env.ts` but become
  optional (the email must be valid when set). `AUTH_SECRET` stays required.
- Document in `.env.example` and the README that these two only create the first
  administrator and can be removed afterwards.
- Update `.kiro/steering/tech.md` and `.kiro/steering/product.md`.

## Assumptions

- The first user being created from whoever first logs in with the configured
  credentials is acceptable, because those credentials already grant full access
  today.
- No data needs migrating: credentials were never stored in the database.

## Risks

- **Empty table is the trigger.** If someone deletes all users, the environment
  credentials, if still configured, create an administrator again. Removing the
  variables after the first login closes this. The README says so.
- **The environment password stays in configuration until removed.** Same exposure
  as today, and no worse.
- **No login rate limiting.** Unchanged and out of scope. Hashes make each guess
  cost the attacker one scrypt computation, but nothing blocks repeated attempts.
- **Proxy export form** (decision 4) is unverified until implementation.

## Migration

One Prisma migration creating `User` and `UserRole`. It does not touch existing
tables. Rollback is dropping the table and restoring the previous `auth.ts` and
`middleware.ts`. Back up the database before running the migration, as with any
migration.
