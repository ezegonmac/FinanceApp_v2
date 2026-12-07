import { prisma } from "@repo/db";
import { NextResponse } from "next/server";
import { userIdOrResponse, viaAccount } from "@/app/api/_lib/ownership";

export const dynamic = "force-dynamic";

// GET /api/months/:year/:month/expenses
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

    const expenses = await prisma.expense.findMany({
      where: { month_id: monthRecord.id, ...viaAccount(user) },
      include: {
        month: true,
        account: true,
        job_run: true,
      },
    });

    return NextResponse.json(expenses, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch expenses" }, { status: 500 });
  }
}
