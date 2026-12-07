# Design

## Context

Observed in the code:

- `apps/web/lib/currentUser.ts` has `requireUserId()`, which reads the id from
  the session. No code reads the user's role.
- `apps/web/proxy.ts` only checks that a session exists.
- `app/admin/page.tsx` renders the admin panel with no check. `app/admin/actions.ts`
  is a `"use server"` file with `runPendingJobAction()`. `app/api/admin/exposure-resync/route.ts`
  has no check beyond the proxy.
- `components/NavLinks.tsx` is a client component. The Admin link is an entry of
  `devLinks`, shown inside the "Dev" dropdown next to Playground and Months.
  `app/layout.tsx` is a server component that renders it when a session exists.
- API route conventions (steering `structure.md`): `export const dynamic =
  "force-dynamic"`, Zod parse before database access, `ZodError` gives 400 and
  other errors 500, and an `OPTIONS()` handler returns 405 with an `Allow` header.
- `authenticate.ts` exports `normalizeEmail`, and `password.ts` exports
  `hashPassword`.

## Goals / Non-goals

Goals: an administrator can list and create users, and only administrators can
reach admin pages, the job action and `/api/admin/*`.

Non-goals: see "Out of scope" in the proposal.

## Decisions

### 1. Role check reads the database

`lib/currentUser.ts` gets:

- `getCurrentUser()`: reads the session, loads `{ id, email, role }` from the
  database and returns it, or null without a session or when the user no longer
  exists.
- `isAdmin()`: `getCurrentUser()` is not null and its role is `ADMIN`.
- `denyUnlessAdmin()`: returns `NextResponse.json({ error: "Forbidden" }, {
  status: 403 })` when the caller is not an administrator, otherwise null.
  Route handlers start with
  `const denied = await denyUnlessAdmin(); if (denied) return denied;`.

Why the database and not a role claim in the JWT: JWT sessions cannot be revoked
before they expire, so a token minted while the user was an administrator would
keep working after a demotion. One indexed lookup by primary key per admin
request is cheap for this app. The ADM-005 scenario "Role change applies at
once" depends on this. A user who was deleted would get no role and be refused.

### 2. Where the checks go

| Surface | Check | Result for a non-administrator |
|---|---|---|
| `app/admin/page.tsx` and `app/admin/users/page.tsx` | `if (!(await isAdmin())) notFound()` | not-found page |
| `runPendingJobAction()` | first line, `if (!(await isAdmin()))` | `{ ok: false, message: "Forbidden" }` |
| `POST /api/admin/exposure-resync` | `denyUnlessAdmin()` before parsing the body | 403 |
| `GET` and `POST /api/admin/users` | `denyUnlessAdmin()` | 403 |

Not-found for pages hides that the pages exist. Unauthenticated requests are
still handled by the proxy (401 for APIs, redirect to `/login` for pages), so the
guards only see signed-in users.

### 3. Users API

`app/api/admin/users/route.ts`:

- `GET`: returns users with an explicit `select` of `id`, `email`, `role` and
  `created_at`, ordered by `id`. `password_hash` is never selected, so it cannot
  leak by accident.
- `POST`: Zod schema `{ email: z.string().email(), password: z.string().min(8).max(128),
  role: z.enum(["USER", "ADMIN"]) }`. The email goes through `normalizeEmail`,
  the password through `hashPassword`, and the result is created with the same
  `select`. A unique violation (`P2002`) returns 409 with "Email already in use".
  The 128-character cap limits the work scrypt does per request.
- `OPTIONS` returns 405 with `Allow: GET, POST`, as in the other routes.

The minimum length of 8 is a starting value, not a verified recommendation.

### 4. Users page

- `app/admin/users/page.tsx`: async server component. It checks the role, reads
  the users with the same `select`, and renders `UsersTable` and `AddUserForm`.
  It reads through Prisma directly, as other pages do, so it does not call its own
  API.
- `components/users/UsersTable.tsx`: uses `DataTable` from `components/ui/data-table.tsx`
  with columns email, role and created date.
- `components/users/AddUserForm.tsx`: client component with local `useState` and
  `fetch`, no form library, as in the other forms. Fields: email, password, role
  (select, default `USER`). Inputs and the button are disabled while submitting,
  errors from the API show in the form, and success clears the form and calls
  `router.refresh()`.

The administrator chooses the new user's password and has to pass it on outside
the app. There is no password change for users yet (backlog), so this is the
only credential they have until then.

### 5. Navigation

`app/layout.tsx` calls `isAdmin()` and passes `isAdmin` to `NavLinks`.
`NavLinks` gets a second dropdown, "Admin", built like the existing "Dev"
dropdown and shown only when `isAdmin` is true. It lists Admin (`/admin`) and
Users (`/admin/users`). The Admin entry is removed from `devLinks`, so the Dev
dropdown keeps Playground and Months for everyone, as today. Hiding the dropdown
is only presentation. The checks in decision 2 are what enforce access.

Two dropdowns share the same trigger styling, so the trigger markup is extracted
into a small component used by both instead of being copied.

## Risks

- **Shared data until AUT-009.** A user created here sees every account and
  transaction. Mitigation: create real users only after AUT-009, see the proposal.
- **Password passed to the new user by the administrator.** No way for the user
  to change it yet. Recorded in the backlog under the user model ideas.
- **Last administrator.** Not a risk in this change, because roles cannot be
  changed and users cannot be removed from the app.
- **No rate limiting on the create endpoint.** It is administrator-only.
