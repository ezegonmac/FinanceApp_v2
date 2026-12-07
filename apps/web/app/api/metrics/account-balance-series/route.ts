import { prisma } from "@repo/db";
import { NextResponse } from "next/server";
import { userIdOrResponse } from "@/app/api/_lib/ownership";

export const dynamic = "force-dynamic";

type AccountBalanceSeriesResponse = {
  months: string[];
  accounts: { id: number; name: string }[];
  series: Record<string, number[]>;
};

const toMonthLabel = (year: number, month: number) =>
  `${year}-${String(month).padStart(2, "0")}`;

// MET-003 Account Balance Series
export async function GET() {
  const user = await userIdOrResponse();
  if (user instanceof Response) return user;
  try {
    const months = await prisma.month.findMany({
      // AUT-009 Only the signed-in user's snapshots
      where: { monthSnapshots: { some: { account: { user_id: user } } } },
      include: {
        monthSnapshots: {
          where: { account: { user_id: user } },
          include: {
            account: {
              select: { id: true, name: true },
            },
          },
        },
      },
      orderBy: [{ year: "asc" }, { month: "asc" }],
    });

    if (months.length === 0) {
      return NextResponse.json(
        { months: [], accounts: [], series: {} } satisfies AccountBalanceSeriesResponse,
        { status: 200 }
      );
    }

    const monthLabels = months.map((m) => toMonthLabel(m.year, m.month));

    const accountNameById = new Map<number, string>();
    for (const month of months) {
      for (const snapshot of month.monthSnapshots) {
        accountNameById.set(snapshot.account_id, snapshot.account.name);
      }
    }

    const accountIds = [...accountNameById.keys()];

    const currentAccounts = await prisma.account.findMany({
      where: { id: { in: accountIds }, user_id: user },
      select: { id: true, balance: true },
    });

    const currentBalanceById = new Map<number, number>(
      currentAccounts.map((account) => [account.id, Number(account.balance)])
    );

    const monthNetByAccount: Array<Map<number, number>> = months.map((month) => {
      const netByAccount = new Map<number, number>();

      for (const snapshot of month.monthSnapshots) {
        const net =
          Number(snapshot.total_incomes) +
          Number(snapshot.total_transactions_in) -
          Number(snapshot.total_transactions_out) -
          Number(snapshot.total_expenses);

        netByAccount.set(snapshot.account_id, net);
      }

      return netByAccount;
    });

    const accounts = [...accountNameById.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "en"));

    const series: Record<string, number[]> = {};

    for (const account of accounts) {
      const values = new Array<number>(monthLabels.length);
      let runningBalance = currentBalanceById.get(account.id) ?? 0;

      for (let i = monthLabels.length - 1; i >= 0; i -= 1) {
        values[i] = runningBalance;
        runningBalance -= monthNetByAccount[i]?.get(account.id) ?? 0;
      }

      series[String(account.id)] = values;
    }

    return NextResponse.json(
      {
        months: monthLabels,
        accounts,
        series,
      } satisfies AccountBalanceSeriesResponse,
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch account balance series" },
      { status: 500 }
    );
  }
}