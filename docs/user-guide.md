# User Guide

A short overview of what you can do in the app and how the main workflows fit
together. For setup, see the [README](../README.md).

Every page requires signing in. Each user sees only their own accounts, money movements, budgets, todos and watchlist. The list of tracked assets and their prices is shared. Administrators can add users from **Admin → Users**.

## What you can do

```mermaid
flowchart LR
    A[Accounts] --> B[Record money movements]
    A --> C[Invest]
    B --> D[Automate with recurrent items]
    D --> E[Confirm manual items in Todos]
    B --> F[Review months and metrics]
    C --> G[Analyze the portfolio]
```

| Area | What it is for | Where |
|---|---|---|
| Accounts | Track each bank account and its balance. | Accounts |
| Incomes, expenses, transfers | Record money coming in, going out, or moving between accounts. | An account's page |
| Recurrent items | Define items that repeat every month (salary, rent, savings, investments). | Recurrent |
| Todos | Confirm recurrent items that are not automated. | Todos |
| Months | See what happened in a month, per account, and set a monthly spending budget. | Current Month |
| Metrics | Charts of balances over time and monthly summaries. | Metrics |
| Investments | Record buy and sell operations and see your positions. | Investments > Portfolio |
| Portfolio analysis | Performance, comparison between assets, and sector/country exposure. | Investments > Performance, Compare, Exposure |

## Core concepts

- **Account.** The base of everything. Its balance is calculated from your
  completed movements plus an initial value set at creation. You cannot edit
  the balance directly. To retire an account, disable it. Accounts are not
  deleted.
- **Month.** Every income, expense, transfer, and investment belongs to a
  month. Each account gets a summary per month.
- **Status.** Items are either pending (not yet applied) or completed (applied
  to the balance).

## Workflows

### 1. Get started

1. Open **Accounts** and create your first account with its initial balance.
2. Open the account page and add incomes, expenses, or transfers to it.
3. Check **Current Month** to see the result.

### 2. Record a one-off movement

The month of the item decides when it takes effect.

```mermaid
flowchart TD
    S[Add income, expense, transfer, or investment] --> Q{Which month?}
    Q -- Current or past --> C[Completed: balance updates now]
    Q -- Future --> P[Pending: waits]
    P -- Month arrives, applied automatically --> C
```

You can edit or delete items. Deleting a completed item reverses its effect on
the balance.

### 3. Automate repeated items

A recurrent item is a rule that creates a real item every month. It can have
a start month, an optional end month, and a status (active, paused, or
cancelled).

```mermaid
flowchart TD
    R[Create recurrent item] --> A{Automated?}
    A -- Yes --> J[Applied automatically each month]
    A -- No --> T[A Todo is created each month]
    T --> U{Your decision}
    U -- Complete --> M[Real movement is recorded]
    U -- Skip --> K[Nothing recorded]
    K -. Reopen .-> T
```

If you create a recurrent item with a start month in the past, it is applied
(or turned into Todos) for every month up to the current one. Deleting a
recurrent item also deletes the items it generated and reverses their effect on
balances.

### 4. Review your finances

- **Current Month** shows the breakdown per account for the month, including
  spending against the monthly budget if you set one. Past months are closed
  automatically and no longer change.
- **Metrics** shows balances over time and monthly summaries.

### 5. Invest and analyze

1. Search for an asset (fund, ETF, ETP, stock, or crypto).
2. Record a buy or sell on an account. You cannot sell more units than you
   hold. The cash impact follows the same current/future month rules as other
   items.
3. Review your positions under **Portfolio**.
4. Use the analysis pages:
   - **Performance:** gains, losses, returns, and portfolio value over time.
   - **Compare:** price history of several assets side by side.
   - **Exposure:** sector and country breakdown, with an indicator of how much
     of the portfolio the data covers.

## Daily update

Once a day, the app applies the recurrent and pending items that are due,
refreshes portfolio data, and closes the previous month.
