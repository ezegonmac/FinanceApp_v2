# FinanceApp

FinanceApp helps you track your finances easily.  
It allows you to manage multiple bank accounts, investments, and transfers in one place.

It is usual to own many bank accounts for different purposes: investing, saving up, daily usage... This makes difficult to track the money. To maintain good finances it is useful to have everything tracked in one place. This allows planning ahead and prevents that sense of moving money with no purpose.

New to the app? Read the [User Guide](docs/user-guide.md) for an overview of what you can do and the main workflows.
## Index
- [User Guide](docs/user-guide.md)
- [Useful Links](#useful-links)
- [Tech Stack](#tech-stack)
- [Setup](#setup)
- [Development Workflow](#development-workflow) (OpenSpec, backlog, where docs live)
- [Dev workflow](#dev-workflow) (Prisma migrations, dependencies)
- Database
  - [Connect to database](#connect-to-database)
  - [Load database dump](#load-database-dump)
  - [Reset the database container](#reset-the-database-container)
  - [Stop the database container](#stop-the-database-container)
  - [Run Prisma DB viewer](#run-prisma-db-viewer)
- [Scheduled job: daily job](#scheduled-job-daily-job)
- [Working with Multiple Branches (Worktrees)](#working-with-multiple-branches-worktrees)

# Useful Links
Domain model (UML)
- ERD (Entity Relationship Diagram): https://dbdiagram.io/d/6988d001bd82f5fce207a50d

![ERD diagram](./erd.png)

- Time Tracker: https://track.toggl.com/timer
- Figma: https://www.figma.com/design/woEmmTwFi1JKnyUZOcUek2/FinanceApp-v2?t=WkrJKEab9Lb9dFqG-0
- Stitch (AI design): https://stitch.withgoogle.com/projects/16204193569097462166?pli=1
- BrandFetch (Brand Logos): https://brandfetch.com/

# Tech Stack
- **Frontend:** Next.js, Tailwind CSS
- **Backend:** Next.js, Prisma ORM
- **Database:** MariaDB
- **Monorepo:** Turborepo
- **Development Tools:** TypeScript

# Setup

### 0. Prerequisites

- Node.js (v22.12 or newer)
- Docker (20.10)
- Turborepo (11.10.0)

### 1. Clone the repository
```bash
git clone https://github.com/ezegonmac/FinanceApp_v2.git
cd FinanceApp_v2
```

### 2. Install dependencies
```
npm install
```

### 3. Configure environment variables

Copy each `.env.example` to `.env`:

| File | Purpose |
|------|---------|
| `.env` | App port, DB connection, cron secret |
| `apps/web/.env` | Web-specific (CRON_SECRET) |
| `packages/db/.env` | `DATABASE_URL` for Prisma CLI migrations |

> `packages/db/.env` must have a `DATABASE_URL` matching the root DB values.

For authentication (`apps/web/.env`), set these values:
- AUTH_SECRET: random 32+ character string used to sign/encrypt session tokens
- AUTH_USER_EMAIL and AUTH_USER_PASSWORD (optional): the first administrator. The first login with these values creates that user in the database with a hashed password. They only work while no user exists, so after that first login you can remove them and change nothing else. Users are stored in the `User` table.

### 4. Start the database container
```
npm run db:start
```

### 5. Run Prisma migrations
Apply existing migrations to the database:
```
npx turbo db:deploy
```

> **Note:** Migrations are NOT applied automatically on `dev` startup. You must run this manually after creating a new database or pulling new migrations.

### 6. Start development server
From the project root folder run:
```
npx turbo run dev --filter=web
```
The app starts on the port defined by `WEB_PORT` in `.env` (default `3000`):
```
http://localhost:3000
```

# Development Workflow

We are currently in a **documentation and discovery phase**: documenting existing
functionality, reviewing the current implementation, and establishing reliable
specifications **before** starting new feature development. We have adopted
**OpenSpec** as the canonical, spec-driven workflow for all future functional
changes.

### Where things live

| Location | Responsibility |
|---|---|
| [`docs/product-backlog.md`](docs/product-backlog.md) | Functional **backlog**: planned, candidate and defect items that are not built yet, including ideas not yet approved. Permanent IDs follow the project's [ID conventions](docs/project-documentation-and-sdd-plan.md). |
| `openspec/specs/` | **Canonical approved** functional specifications (what the system is agreed to do). |
| `openspec/changes/` | Proposed and approved **changes** currently being specified or implemented. |
| [`docs/`](docs/) | Project documentation: the SDD plan, the backlog, and methodology. |
| `.kiro/steering/` | Persistent instructions and project context for Kiro. |

### Creating a new feature

1. **Capture the idea** — record a sufficiently defined idea in
   [`docs/product-backlog.md`](docs/product-backlog.md) and assign it a permanent
   ID per the ID conventions.
2. **Explore and clarify** — investigate the existing implementation and clarify
   requirements before proposing changes.
3. **Specify the change** — create an OpenSpec change proposal with requirements
   and scenarios (`/opsx-propose`).
4. **Review and approve** — review the proposal before implementation begins.
5. **Implement** — develop the feature from the approved change and its tasks.
6. **Validate** — run the relevant tests and verify the implementation satisfies
   the approved requirements.
7. **Complete** — update the canonical `openspec/specs/` to reflect the
   implemented behavior and archive the completed change per the OpenSpec
   workflow.

The methodology behind this is documented in
[`docs/project-documentation-and-sdd-plan.md`](docs/project-documentation-and-sdd-plan.md).

# Dev workflow

ERD → Prisma schema → Migration → Prisma Client → API → UI

Prisma schema: 
```
packages/db/prisma/schema.prisma
```

Run prisma migration (from packages/db): 
```
npx prisma migrate dev --name <schema_name>
```
or (prefered):
```
npx turbo db:migrate -- --name <schema_name>
```

Generate prisma client:
(from the root folder)
```
npx turbo db:generate
```

## Install new dependencies
From the root folder run
```
npm install <dependency_name> --workspace=<package_name>
```
ie:
```
npm install zod --workspace=apps/web
```

# Connect to database
Confirm that the database container is running
```
docker ps
```
Exec into the container and enter password
```
docker exec -it <DB_CONTAINER_NAME> mariadb -u <DB_USER> -p
```

# Load database dump
If you have a `db-dump.sql` file, restore it with:
```
docker exec -i <DB_CONTAINER_NAME> mariadb -u <DB_USER> -p<DB_PASSWORD> <DB_NAME> < db-dump.sql
```
To create a dump from your current database:
```
docker exec <DB_CONTAINER_NAME> mariadb-dump -u <DB_USER> -p<DB_PASSWORD> --complete-insert --skip-comments <DB_NAME> > db-dump.sql
```

# Reset the database container
```
npx turbo db:force_reset
```

# Stop the database container
```
npm run db:stop
```

# Run Prisma DB viewer
From packages/db run
```
npx prisma studio
```

# Scheduled job: daily job
The endpoint below processes PENDING incomes, expenses and transactions for the current month using Europe/Madrid timezone.
It also applies active recurrent incomes and recurrent investments once per month (idempotent run-log by month), syncs investment prices, and fetches portfolio exposure data (sector & country breakdowns) from Yahoo Finance.
```
POST /api/internal/jobs/apply-pending-transactions
Authorization: Bearer <CRON_SECRET>
```

Snapshot lifecycle:
- Recalculates current month snapshots for all active accounts (live/provisional values)
- Finalizes previous month snapshots (`is_final = true`, `closed_at` set)
- Keeps historical months locked unless data is edited and recalculated

Month snapshots endpoint:
```
GET /api/months/:year/:month/snapshots
```
For the current month, snapshots are refreshed before returning data so metrics are always available.

Example cURL:
```
curl -X POST http://localhost:3000/api/internal/jobs/apply-pending-transactions \
  -H "Authorization: Bearer <CRON_SECRET>"
```

To automate from a server cron (daily near end of day in Europe/Madrid):
```
55 23 * * * curl -X POST http://localhost:3000/api/internal/jobs/apply-pending-transactions -H "Authorization: Bearer <CRON_SECRET>"
```

# Working with Multiple Branches (Worktrees)

Use git worktrees to run multiple branches simultaneously, each with its own Kiro session.

### 1. Create a worktree for parallel work

```bash
git worktree add ../finance-design -b feature/design
```

This creates a second working directory on a separate branch:
```
~/projects/
  finance-app/        -> feature/auth   (original)
  finance-app-design/     -> feature/design (worktree)
```

### 2. Configure each instance

Each worktree has its own `.env`. Use different ports and (optionally) different databases:

**Instance A** (`.env`):
```env
WEB_PORT=3000
DB_PORT=3309
```

**Instance B** (`.env`):
```env
WEB_PORT=3001
DB_PORT=3310
```

If using separate databases, also update `DB_NAME` and `packages/db/.env` accordingly.

### 3. Run independently

Open each folder in its own VS Code/Kiro window. Run `npx turbo run dev --filter=web` in each. The agents won't interfere since they operate on different branches and directories.

### 4. Merge when ready

```bash
git checkout main
git merge feature/backend
git merge feature/frontend
```

Resolve conflicts if needed.

# Screenshots


