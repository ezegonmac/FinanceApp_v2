## ADDED Requirements

### Requirement: AUT-009 Data Isolation Per User
The system SHALL keep each user's personal financial data separate: accounts and
everything attached to them (incomes, expenses, transactions, recurrent items,
investments, snapshots), month budgets and todos. A signed-in user SHALL only
read, create, change or delete records that belong to them, and every total,
series and portfolio figure SHALL be computed only from their records.

#### Scenario: Lists contain only own records
- **WHEN** a user requests a list of accounts, incomes, expenses, transactions, recurrent items, investments or todos
- **THEN** the system returns only records that belong to that user

#### Scenario: Another user's record by id
- **WHEN** a user requests, changes or deletes a record by id and that record belongs to another user
- **THEN** the system returns a 404 status, the same as for a record that does not exist
- **AND** the record is not changed

#### Scenario: Another user's account as a parent
- **WHEN** a user creates an income, expense, transaction, recurrent item, investment or todo on an account that belongs to another user
- **THEN** the system returns a 404 status for the account and creates nothing

#### Scenario: Transaction between accounts of different users
- **WHEN** a user submits a transaction or recurrent transaction whose source or destination account belongs to another user
- **THEN** the system creates nothing and returns a 404 status

#### Scenario: New records belong to the creator
- **WHEN** a user creates an account, a month budget or a todo
- **THEN** the record belongs to that user and no other user can see it

#### Scenario: Totals use own data only
- **WHEN** a user requests balances, a monthly summary, expenses by kind, an account balance series, month snapshots, portfolio positions, performance or exposure
- **THEN** the figures include only that user's records

#### Scenario: Budget per user and month
- **WHEN** two users set a budget for the same month
- **THEN** each user has their own budget and neither overwrites the other

#### Scenario: Pages show own records only
- **WHEN** a user opens a page for an account, income, expense, transaction or the list pages
- **THEN** the page shows only that user's records
- **AND** a page for another user's record shows a not-found page

#### Scenario: Favorites per user
- **WHEN** a user adds an asset to or removes it from their watchlist
- **THEN** the change affects only that user's watchlist
- **AND** the asset lists, summary and selectors show an asset as a favorite only for users who added it

#### Scenario: Shared market data
- **WHEN** any user searches or views assets, prices or asset exposure data
- **THEN** the system serves the same shared market data to every user

#### Scenario: Daily job covers every user
- **WHEN** the daily job runs
- **THEN** it processes the due items of every user and each created todo belongs to the owner of its recurrent item's account

#### Scenario: Existing data assigned on upgrade
- **WHEN** the system is upgraded while accounts, month budgets, todos or favorite assets already exist
- **THEN** all of them belong to the first administrator
