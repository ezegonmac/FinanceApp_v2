import { prisma } from "@repo/db";
import { getEuropeMadridDateParts } from "@repo/utils";
import { NextResponse } from "next/server";
import { recalculateAllSnapshotsForMonth } from "@/app/api/_lib/snapshots/recalculateMonthSnapshot";
import { userIdOrResponse } from "@/app/api/_lib/ownership";

export const dynamic = "force-dynamic";

// GET /api/months/:year/:month/snapshots
// MON-004 Month Snapshots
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

    const { year: currentYear, month: currentMonth } = getEuropeMadridDateParts();
    const isCurrentMonth = year === currentYear && month === currentMonth;

    if (isCurrentMonth) {
      await recalculateAllSnapshotsForMonth(monthRecord.id, {
        includeAllActiveAccounts: true,
        isFinal: false,
        userId: user,
      });
    }

    const snapshots = await prisma.monthSnapshot.findMany({
      where: { month_id: monthRecord.id, account: { user_id: user } },
      include: { account: true },
      orderBy: { account: { name: "asc" } },
    });

    return NextResponse.json(snapshots, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch snapshots" }, { status: 500 });
  }
}
