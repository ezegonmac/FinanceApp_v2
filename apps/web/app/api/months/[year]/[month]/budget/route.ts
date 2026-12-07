import { prisma } from "@repo/db";
import { NextResponse } from "next/server";
import { z } from "zod";
import { userIdOrResponse } from "@/app/api/_lib/ownership";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ year: string; month: string }> };

const budgetSchema = z.object({
  amount: z.number().nonnegative(),
});

// GET /api/months/:year/:month/budget
// MON-003 Monthly Budget
export async function GET(_request: Request, { params }: Params) {
  const user = await userIdOrResponse();
  if (user instanceof Response) return user;
  const { year: yearStr, month: monthStr } = await params;
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);

  try {
    const monthRecord = await prisma.month.findUnique({
      where: { year_month: { year, month } },
      include: { budgets: { where: { user_id: user } } },
    });

    const budgetRecord = monthRecord?.budgets[0];
    if (!monthRecord || !budgetRecord) {
      return NextResponse.json({ budget: null }, { status: 200 });
    }

    return NextResponse.json(
      { budget: { id: budgetRecord.id, amount: Number(budgetRecord.amount) } },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/months/:year/:month/budget error:", error);
    return NextResponse.json(
      { error: "Failed to fetch budget" },
      { status: 500 }
    );
  }
}

// PUT /api/months/:year/:month/budget (upsert)
export async function PUT(request: Request, { params }: Params) {
  const user = await userIdOrResponse();
  if (user instanceof Response) return user;
  const { year: yearStr, month: monthStr } = await params;
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);

  try {
    const body = await request.json();
    const parsed = budgetSchema.parse(body);

    // Ensure month exists
    const monthRecord = await prisma.month.upsert({
      where: { year_month: { year, month } },
      create: { year, month },
      update: {},
    });

    // AUT-009 One budget per user and month
    const budget = await prisma.monthBudget.upsert({
      where: { user_month: { user_id: user, month_id: monthRecord.id } },
      create: { user_id: user, month_id: monthRecord.id, amount: parsed.amount },
      update: { amount: parsed.amount },
    });

    return NextResponse.json(
      { budget: { id: budget.id, amount: Number(budget.amount) } },
      { status: 200 }
    );
  } catch (error) {
    console.error("PUT /api/months/:year/:month/budget error:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.errors },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to save budget" },
      { status: 500 }
    );
  }
}

export function OPTIONS() {
  return NextResponse.json(
    {},
    { status: 405, headers: { Allow: "GET, PUT" } }
  );
}
