# Project Structure

## Root Layout

```
<repo-root>/
├── apps/
│   ├── web/          # Main Next.js application
│   └── docs/         # Placeholder docs app (boilerplate)
├── packages/
│   ├── db/           # Prisma client + schema
│   ├── ui/           # Shared UI components
│   ├── utils/        # Shared utilities
│   ├── eslint-config/
│   └── typescript-config/
├── docs/             # Project documentation (SDD plan, product backlog)
├── openspec/         # Canonical specs (specs/) and proposed changes (changes/)
├── docker/           # Docker support files
├── docker-compose.yml # Local MariaDB service (used by db:start/db:stop)
├── package.json      # Root workspace scripts
├── turbo.json        # Turbo pipeline config
└── design.md         # Brand tokens, design system reference
```

## apps/web Structure

```
apps/web/
├── app/
│   ├── layout.tsx              # Root layout: nav, fonts, DebugProvider
│   ├── page.tsx                # Home/dashboard
│   ├── login/                  # Login page (Auth.js credentials)
│   ├── accounts/               # Account list + [id] detail
│   ├── admin/                  # Admin panel (job trigger, debug), administrators only
│   │   └── users/              # User list and creation (administrators only)
│   ├── expenses/[id]/          # Expense detail
│   ├── incomes/[id]/           # Income detail
│   ├── transactions/[id]/      # Transaction detail
│   ├── recurrent/              # Recurrent items overview
│   ├── investments/            # Investments & portfolio views
│   ├── financial-products/     # Tracked assets / price charts
│   ├── months/
│   │   ├── current/            # Redirect to current month
│   │   └── [year]/[month]/     # Month detail breakdown
│   ├── metrics/                # Charts and financial metrics
│   ├── todos/                  # Todos list
│   ├── playground/             # Dev playground (dev only)
│   └── api/
│       ├── _lib/               # Server-side logic (NOT route handlers); ownership.ts scopes queries per user
│       │   ├── jobs/           # Daily job + per-type processors
│       │   └── snapshots/      # MonthSnapshot recalculation
│       ├── auth/               # Auth.js (NextAuth) handler
│       ├── accounts/           # GET, POST + nested [id]/expenses|incomes|transactions|investments
│       ├── expenses/           # GET, POST, PATCH, DELETE
│       ├── incomes/
│       ├── transactions/
│       ├── investments/        # Investment operations + portfolio endpoints
│       ├── financial-products/ # Asset search, prices, tracking
│       ├── recurrent-expenses/
│       ├── recurrent-incomes/
│       ├── recurrent-transactions/
│       ├── recurrent-investments/
│       ├── months/             # Month upsert + nested queries
│       ├── metrics/            # Balances, monthly-summary, balance-series
│       ├── admin/              # Admin operations (exposure re-sync, users), administrators only
│       ├── todos/
│       └── internal/jobs/      # Cron-only endpoint (Bearer auth)
├── components/
│   ├── ui/                     # shadcn primitives (button, input, table, dialog…)
│   ├── accounts/
│   ├── expenses/
│   ├── incomes/
│   ├── transactions/
│   ├── recurrent-expenses/
│   ├── recurrent-incomes/
│   ├── recurrent-transactions/
│   ├── snapshots/
│   ├── metrics/
│   ├── todos/
│   ├── users/                  # UsersTable, AddUserForm (admin)
│   └── debug/                  # DebugContext + DebugIndicator
└── lib/
    ├── utils.ts                # cn() helper
    ├── auth.ts                 # Auth.js setup (login, JWT session)
    ├── authenticate.ts         # Login check, first administrator from env
    ├── password.ts             # scrypt hashPassword / verifyPassword
    └── currentUser.ts          # requireUserId, isAdmin, denyUnlessAdmin
```

## Naming Conventions

| Context | Convention |
|---------|-----------|
| Component files | PascalCase `.tsx` (e.g. `AddExpenseForm.tsx`) |
| Utility / API files | camelCase `.ts` (e.g. `recalculateMonthSnapshot.ts`) |
| API route paths | kebab-case (e.g. `/api/recurrent-expenses`) |
| Database columns | `snake_case` (Prisma schema) |
| TS variables/props | camelCase |
| TS types/interfaces/components | PascalCase |
| Enum values | `SCREAMING_SNAKE_CASE` |

## Component Patterns

- **`'use client'`** at the top of any component using hooks or browser APIs; all other components are RSC by default
- **Page files** (`page.tsx`) are async server components that fetch data and pass it down
- **Domain component naming:** `<Domain>Table.tsx`, `Add<Domain>Form.tsx`, `Edit<Domain>Form.tsx`, `<Domain>View.tsx`
- **Forms** use local `useState` + `fetch` to API routes (no form library)
- **Data tables** always use `DataTable` from `components/ui/data-table.tsx` (TanStack Table)
- **Server Actions** (`"use server"`) are used only in the admin panel

## API Route Patterns

- Every route file exports `export const dynamic = "force-dynamic"` (Prisma requirement)
- Zod schema is declared at the top of the file and `.parse(body)` is called before any DB access
- Every route and page that reads or writes personal data scopes it to the signed-in user with the helpers in `app/api/_lib/ownership.ts` (`userIdOrResponse`, `ownedBy`, `viaAccount`, `viaTransactionAccounts`, `findOwnAccount`, `ownsAllAccounts`). Another user's record returns the same 404 as a missing one. Pages use `requireUserId()` and `notFound()`. The daily job is system-wide and reads no session
- `ZodError` → 400, all other errors → 500
- Every route file exports an `OPTIONS()` handler returning 405 with an `Allow` header
- Routes under `/api/admin/` start with `denyUnlessAdmin()` from `lib/currentUser.ts` (403 for non-administrators); admin pages call `isAdmin()` and `notFound()`, and server actions check `isAdmin()` themselves
- Account-scoped resources live under `/api/accounts/[id]/<resource>` (nested routes)
- The internal cron endpoint (`/api/internal/jobs/...`) checks `Authorization: Bearer <CRON_SECRET>`

## packages/db

- `prisma/schema.prisma` — single source of truth for the data model
- `src/client.ts` — Prisma singleton (safe for Next.js HMR in dev)
- Import as `import { prisma } from "@repo/db"` from any app

## packages/utils

- `src/dates.ts` — all date/timezone helpers; always use `getEuropeMadridDateParts()` for "current date" logic
- Import as `import { ... } from "@repo/utils"`
