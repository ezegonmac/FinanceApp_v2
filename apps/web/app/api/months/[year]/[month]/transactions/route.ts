import { prisma } from "@repo/db";
import { NextResponse } from "next/server";
import { userIdOrResponse, viaTransactionAccounts } from "@/app/api/_lib/ownership";

export const dynamic = "force-dynamic";

// GET /api/months/:year/:month/transactions
export async function GET(
  request: Request,
  { params }: { params: Promise<{ year: string; month: string }> }
) {
  const user = await userIdOrResponse();
  if (user instanceof Response) return user;
  try {
    const { year: yearParam, month: monthParam } = await params;
    const year = Number(yearParam);
    const month = Number(monthParam);

    if (Number.isNaN(year) || Number.isNaN(month)) {
      return NextResponse.json({ error: "Invalid year or month" }, { status: 400 });
    }

    const monthRecord = await prisma.month.findUnique({
      where: { year_month: { year, month } },
    });

    if (!monthRecord) {
      return NextResponse.json([], { status: 200 });
    }

    const transactions = await prisma.transaction.findMany({
      where: { month_id: monthRecord.id, ...viaTransactionAccounts(user) },
      include: {
        month: true,
        from_account: true,
        to_account: true,
      },
    });

    return NextResponse.json(transactions, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch transactions" }, { status: 500 });
  }
}
