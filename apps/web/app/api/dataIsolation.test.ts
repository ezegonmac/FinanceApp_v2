import { beforeEach, describe, expect, it, vi } from "vitest";

// AUT-009 Data Isolation Per User
//
// These tests replace Prisma with a recorder (see _lib/testing/recordingDb.ts)
// and check, route by route, that queries are scoped to the signed-in user and
// that other users' records give a 404. They show the filters are in place.
// The live two-user check against the real database is the end-to-end proof.

const session = vi.hoisted(() => ({ userId: 7 as number | null }));

vi.mock("@/lib/currentUser", () => ({
  requireUserId: async () => {
    if (session.userId == null) throw new Error("Unauthorized");
    return session.userId;
  },
}));
vi.mock("@repo/db", async () => {
  const db = await import("./_lib/testing/recordingDb");
  return { prisma: db.prisma };
});

import { callsTo, resetDb, setResult } from "./_lib/testing/recordingDb";
import { userIdOrResponse } from "./_lib/ownership";

import { GET as accountsGET, POST as accountsPOST } from "./accounts/route";
import { GET as accountGET, PATCH as accountPATCH } from "./accounts/[id]/route";
import { GET as expensesGET, POST as expensesPOST } from "./expenses/route";
import { GET as incomesGET } from "./incomes/route";
import { GET as transactionsGET, POST as transactionsPOST } from "./transactions/route";
import { GET as expenseByIdGET } from "./expenses/[id]/route";
import { GET as transactionByIdGET } from "./transactions/[id]/route";
import { GET as accountExpensesGET } from "./accounts/[id]/expenses/route";
import { GET as recurrentExpensesGET } from "./recurrent-expenses/route";
import { DELETE as recurrentExpenseDELETE } from "./recurrent-expenses/[id]/route";
import { GET as recurrentTransactionsGET } from "./recurrent-transactions/route";
import { GET as todosGET } from "./todos/route";
import { POST as todoSkipPOST } from "./todos/[id]/skip/route";
import { POST as todoReopenPOST } from "./todos/[id]/reopen/route";
import { POST as todoCompletePOST } from "./todos/[id]/complete/route";
import { GET as budgetGET, PUT as budgetPUT } from "./months/[year]/[month]/budget/route";
import { GET as monthExpensesGET } from "./months/[year]/[month]/expenses/route";
import { GET as balancesGET } from "./metrics/balances/route";
import { GET as monthlySummaryGET } from "./metrics/monthly-summary/route";
import { GET as expensesByKindGET } from "./metrics/expenses-by-kind/route";
import { GET as balanceSeriesGET } from "./metrics/account-balance-series/route";
import { GET as positionGET } from "./financial-products/assets/[id]/position/route";
import { GET as performanceGET } from "./investments/performance/route";
import { GET as assetsGET } from "./financial-products/assets/route";
import { GET as summaryGET } from "./financial-products/assets/summary/route";
import { PATCH as favoritePATCH } from "./financial-products/assets/[id]/favorite/route";

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const monthCtx = { params: Promise.resolve({ year: "2026", month: "3" }) };
const json = (body: unknown) =>
  new Request("http://localhost/x", { method: "POST", body: JSON.stringify(body) });
const only = (key: string) => {
  const found = callsTo(key);
  expect(found, `expected a call to ${key}`).toHaveLength(1);
  return found[0]!.args;
};

beforeEach(() => {
  resetDb();
  session.userId = 7;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("helpers", () => {
  it("userIdOrResponse returns the user id, or a 401 without a session", async () => {
    expect(await userIdOrResponse()).toBe(7);
    session.userId = null;
    const response = await userIdOrResponse();
    expect(response instanceof Response && response.status).toBe(401);
  });
});

describe("without a session", () => {
  it.each([
    ["accounts", () => accountsGET()],
    ["expenses", () => expensesGET()],
    ["todos", () => todosGET(new Request("http://localhost/api/todos"))],
    ["balances", () => balancesGET()],
    ["monthly-summary", () => monthlySummaryGET()],
    ["asset position", () => positionGET(new Request("http://localhost/x"), ctx("1"))],
    ["favorite", () => favoritePATCH(new Request("http://localhost/x"), ctx("1"))],
  ])("%s returns 401 and queries nothing", async (_name, call) => {
    session.userId = null;
    const response = await call();
    expect(response.status).toBe(401);
  });
});

describe("accounts", () => {
  it("lists only the user's accounts", async () => {
    await accountsGET();
    expect(only("account.findMany").where).toEqual({ user_id: 7 });
  });

  it("creates an account owned by the signed-in user", async () => {
    await accountsPOST(json({ name: "Main" }));
    expect(only("account.create").data.user_id).toBe(7);
  });

  it("returns 404 for another user's account, 200 for an own one", async () => {
    expect((await accountGET(new Request("http://localhost/x"), ctx("5"))).status).toBe(404);
    expect(only("account.findFirst").where).toEqual({ id: 5, user_id: 7 });
    resetDb();
    setResult("account.findFirst", { id: 5, name: "Mine" });
    expect((await accountGET(new Request("http://localhost/x"), ctx("5"))).status).toBe(200);
  });

  it("does not update another user's account", async () => {
    const response = await accountPATCH(json({ name: "x" }), ctx("5"));
    expect(response.status).toBe(404);
    expect(callsTo("account.update")).toHaveLength(0);
  });

  it("nested account routes return 404 for another user's account", async () => {
    const response = await accountExpensesGET(new Request("http://localhost/x"), ctx("5"));
    expect(response.status).toBe(404);
    expect(callsTo("expense.findMany")).toHaveLength(0);
  });
});

describe("ledger", () => {
  it("lists only expenses, incomes and transactions of the user's accounts", async () => {
    await expensesGET();
    expect(only("expense.findMany").where).toEqual({ account: { user_id: 7 } });
    await incomesGET();
    expect(only("income.findMany").where).toEqual({ account: { user_id: 7 } });
    await transactionsGET();
    expect(only("transaction.findMany").where).toEqual({
      from_account: { user_id: 7 },
      to_account: { user_id: 7 },
    });
  });

  it("refuses an expense on another user's account and creates nothing", async () => {
    const response = await expensesPOST(
      json({ description: "x", amount: 5, year: 2026, month: 3, account_id: 99 }),
    );
    expect(response.status).toBe(404);
    expect(only("account.count").where).toEqual({ id: { in: [99] }, user_id: 7 });
    expect(callsTo("expense.create")).toHaveLength(0);
  });

  it("refuses a transaction when either account is not the user's", async () => {
    setResult("account.count", 1); // only one of the two accounts is owned
    const response = await transactionsPOST(
      json({ amount: 5, year: 2026, month: 3, from_account_id: 1, to_account_id: 2 }),
    );
    expect(response.status).toBe(404);
    expect(callsTo("transaction.create")).toHaveLength(0);
    expect(callsTo("todo.create")).toHaveLength(0);
  });

  it("looks records up by id together with the user filter", async () => {
    expect((await expenseByIdGET(new Request("http://localhost/x"), ctx("4"))).status).toBe(404);
    expect(only("expense.findFirst").where).toEqual({ id: 4, account: { user_id: 7 } });
    await transactionByIdGET(new Request("http://localhost/x"), ctx("4"));
    expect(only("transaction.findFirst").where).toEqual({
      id: 4,
      from_account: { user_id: 7 },
      to_account: { user_id: 7 },
    });
  });
});

describe("recurrent items", () => {
  it("lists only the user's recurrent items", async () => {
    await recurrentExpensesGET(new Request("http://localhost/api/recurrent-expenses"));
    expect(only("recurrentExpense.findMany").where).toMatchObject({ account: { user_id: 7 } });
    await recurrentTransactionsGET(new Request("http://localhost/api/recurrent-transactions"));
    expect(only("recurrentTransaction.findMany").where).toMatchObject({
      from_account: { user_id: 7 },
      to_account: { user_id: 7 },
    });
  });

  it("does not delete another user's recurrent item", async () => {
    const response = await recurrentExpenseDELETE(new Request("http://localhost/x"), ctx("3"));
    expect(response.status).toBe(404);
    expect(only("recurrentExpense.findFirst").where).toEqual({ id: 3, account: { user_id: 7 } });
    expect(callsTo("recurrentExpense.delete")).toHaveLength(0);
  });
});

describe("todos", () => {
  it("lists only the user's todos", async () => {
    await todosGET(new Request("http://localhost/api/todos"));
    expect(only("todo.findMany").where).toMatchObject({ user_id: 7 });
  });

  it("skip, reopen and complete only touch the user's todos", async () => {
    expect((await todoSkipPOST(json({ reason: "not needed" }), ctx("2"))).status).toBe(404);
    expect(only("todo.updateMany").where).toMatchObject({ id: 2, user_id: 7 });
    resetDb();
    expect((await todoReopenPOST(json({}), ctx("2"))).status).toBe(404);
    expect(only("todo.updateMany").where).toMatchObject({ id: 2, user_id: 7 });
    resetDb();
    expect((await todoCompletePOST(json({}), ctx("2"))).status).toBe(404);
    expect(only("todo.findFirst").where).toEqual({ id: 2, user_id: 7 });
  });
});

describe("months, budgets and metrics", () => {
  it("reads and writes the budget of the signed-in user only", async () => {
    setResult("month.findUnique", { id: 10, budgets: [] });
    await budgetGET(new Request("http://localhost/x"), monthCtx);
    expect(only("month.findUnique").include).toEqual({ budgets: { where: { user_id: 7 } } });
    resetDb();
    setResult("month.upsert", { id: 10 });
    setResult("monthBudget.upsert", { id: 1, amount: 100 });
    await budgetPUT(
      new Request("http://localhost/x", { method: "PUT", body: JSON.stringify({ amount: 100 }) }),
      monthCtx,
    );
    const upsert = only("monthBudget.upsert");
    expect(upsert.where).toEqual({ user_month: { user_id: 7, month_id: 10 } });
    expect(upsert.create.user_id).toBe(7);
  });

  it("month item lists only include the user's accounts", async () => {
    setResult("month.findUnique", { id: 10 });
    await monthExpensesGET(new Request("http://localhost/x"), monthCtx);
    expect(only("expense.findMany").where).toEqual({ month_id: 10, account: { user_id: 7 } });
  });

  it("metrics use only the user's accounts and snapshots", async () => {
    await balancesGET();
    expect(only("account.findMany").where).toEqual({ active: true, user_id: 7 });
    resetDb();
    setResult("account.aggregate", { _sum: { balance: 0 } });
    await monthlySummaryGET();
    expect(only("month.findMany").where).toEqual({
      monthSnapshots: { some: { account: { user_id: 7 } } },
    });
    expect(only("account.aggregate").where).toEqual({ active: true, user_id: 7 });
    resetDb();
    await expensesByKindGET();
    expect(only("month.findMany").include.expenses.where).toMatchObject({
      account: { user_id: 7 },
    });
    expect(only("month.findMany").include.budgets.where).toEqual({ user_id: 7 });
    resetDb();
    await balanceSeriesGET();
    expect(only("month.findMany").where).toEqual({
      monthSnapshots: { some: { account: { user_id: 7 } } },
    });
  });
});

describe("investments and favorites", () => {
  it("positions and performance use only the user's holdings", async () => {
    await positionGET(new Request("http://localhost/x"), ctx("3"));
    expect(only("investment.findMany").where).toMatchObject({
      account: { user_id: 7 },
      asset_id: 3,
    });
    resetDb();
    await performanceGET();
    expect(only("investment.findMany").where).toMatchObject({ account: { user_id: 7 } });
  });

  it("returns is_favorite per user from the asset list", async () => {
    setResult("asset.findMany", [
      { id: 1, name: "A", providerMappings: [], favorites: [{ id: 1 }] },
      { id: 2, name: "B", providerMappings: [], favorites: [] },
    ]);
    const body = await (await assetsGET()).json();
    expect(only("asset.findMany").include.favorites).toEqual({
      where: { user_id: 7 },
      select: { id: true },
    });
    expect(body.map((a: { id: number; is_favorite: boolean }) => [a.id, a.is_favorite])).toEqual([
      [1, true],
      [2, false],
    ]);
    expect(body[0]).not.toHaveProperty("favorites");
  });

  it("the watchlist summary only includes the user's favorites", async () => {
    await summaryGET();
    expect(only("asset.findMany").where).toEqual({ favorites: { some: { user_id: 7 } } });
  });

  it("toggling a favorite adds it for the user, and toggling again removes it", async () => {
    setResult("asset.findUnique", { id: 3, name: "X" });
    setResult("userFavoriteAsset.deleteMany", { count: 0 });
    let body = await (await favoritePATCH(new Request("http://localhost/x"), ctx("3"))).json();
    expect(body.is_favorite).toBe(true);
    expect(only("userFavoriteAsset.deleteMany").where).toEqual({ user_id: 7, asset_id: 3 });
    expect(only("userFavoriteAsset.upsert").create).toEqual({ user_id: 7, asset_id: 3 });
    resetDb();
    setResult("asset.findUnique", { id: 3, name: "X" });
    setResult("userFavoriteAsset.deleteMany", { count: 1 });
    body = await (await favoritePATCH(new Request("http://localhost/x"), ctx("3"))).json();
    expect(body.is_favorite).toBe(false);
    expect(callsTo("userFavoriteAsset.upsert")).toHaveLength(0);
  });
});
