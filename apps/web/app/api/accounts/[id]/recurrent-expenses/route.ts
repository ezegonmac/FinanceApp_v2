import { prisma } from "@repo/db";
import { getEuropeMadridDateParts } from "@repo/utils";
import { NextResponse } from "next/server";
import { z } from "zod";
import { recalculateMonthSnapshot } from "@/app/api/_lib/snapshots/recalculateMonthSnapshot";
import { findOwnAccount, notFoundResponse, userIdOrResponse } from "@/app/api/_lib/ownership";

export const dynamic = "force-dynamic";

const recurrentExpenseSchema = z.object({
  amount: z.number().positive(),
  analytics_amount: z.number().nonnegative().optional(),
  description: z.string().optional(),
  kind: z.enum(["FIXED", "VARIABLE"]).optional(),
  automated: z.boolean().optional(),
  status: z.enum(["ACTIVE", "PAUSED", "CANCELLED"]).optional(),
  start_month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  end_month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  next_run_year: z.number().int().optional(),
  next_run_month: z.number().int().min(1).max(12).optional(),
});

function parseYearMonthToDate(value?: string) {
  if (!value) return null;
  const [yearStr, monthStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  return new Date(Date.UTC(year, month - 1, 1));
}

function compareYearMonth(aYear: number, aMonth: number, bYear: number, bMonth: number) {
  if (aYear !== bYear) return aYear - bYear;
  return aMonth - bMonth;
}

function getNextYearMonth(year: number, month: number) {
  if (month === 12) return { year: year + 1, month: 1 };
  return { year, month: month + 1 };
}

function getYearMonthRange(startYear: number, startMonth: number, endYear: number, endMonth: number) {
  const result: Array<{ year: number; month: number }> = [];
  let cursorYear = startYear;
  let cursorMonth = startMonth;

  while (compareYearMonth(cursorYear, cursorMonth, endYear, endMonth) <= 0) {
    result.push({ year: cursorYear, month: cursorMonth });
    const next = getNextYearMonth(cursorYear, cursorMonth);
    cursorYear = next.year;
    cursorMonth = next.month;
  }

  return result;
}

interface RouteContext {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(request: Request, { params }: RouteContext) {
  const user = await userIdOrResponse();
  if (user instanceof Response) return user;
  try {
    const { id } = await params;
    const accountId = Number(id);

    if (Number.isNaN(accountId)) {
      return NextResponse.json({ error: "Invalid account id" }, { status: 400 });
    }
    if (!(await findOwnAccount(user, accountId))) return notFoundResponse("Account");

    const recurrentExpenses = await prisma.recurrentExpense.findMany({
      where: { account_id: accountId },
      include: {
        last_applied_month: true,
      },
      orderBy: { id: "desc" },
    });

    return NextResponse.json(recurrentExpenses, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to fetch recurrent expenses",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

// REC-001 Create a Recurrent Item
// REC-002 Backfill on Creation
// REC-004 Open-Ended Recurrences
export async function POST(request: Request, { params }: RouteContext) {
  const user = await userIdOrResponse();
  if (user instanceof Response) return user;
  try {
    const { id } = await params;
    const accountId = Number(id);

    if (Number.isNaN(accountId)) {
      return NextResponse.json({ error: "Invalid account id" }, { status: 400 });
    }
    if (!(await findOwnAccount(user, accountId))) return notFoundResponse("Account");

    const body = await request.json();
    const parsed = recurrentExpenseSchema.parse(body);
    const { year: currentYear, month: currentMonth } = getEuropeMadridDateParts();
    const startMonthDate = parseYearMonthToDate(parsed.start_month) ?? null;
    const endMonthDate = parseYearMonthToDate(parsed.end_month) ?? null;

    if (startMonthDate && endMonthDate && endMonthDate < startMonthDate) {
      return NextResponse.json(
        { error: "end_month cannot be earlier than start_month" },
        { status: 400 }
      );
    }

    const recurrentExpense = await prisma.recurrentExpense.create({
      data: {
        account_id: accountId,
        amount: parsed.amount,
        analytics_amount: parsed.analytics_amount ?? parsed.amount,
        description: parsed.description,
        kind: parsed.kind ?? "FIXED",
        automated: parsed.automated ?? true,
        status: parsed.status ?? "ACTIVE",
        start_month: startMonthDate ?? undefined,
        end_month: endMonthDate ?? undefined,
        next_run_year: parsed.next_run_year ?? currentYear,
        next_run_month: parsed.next_run_month ?? currentMonth,
      },
    });

    const affectedMonthIds = new Set<number>();
    let appliedCount = 0;

    if (recurrentExpense.status === "ACTIVE" && !recurrentExpense.automated) {
      const startYear = startMonthDate ? startMonthDate.getUTCFullYear() : currentYear;
      const startMonth = startMonthDate ? startMonthDate.getUTCMonth() + 1 : currentMonth;
      let endYear = currentYear;
      let endMonth = currentMonth;

      if (endMonthDate) {
        const candidateYear = endMonthDate.getUTCFullYear();
        const candidateMonth = endMonthDate.getUTCMonth() + 1;
        if (compareYearMonth(candidateYear, candidateMonth, endYear, endMonth) < 0) {
          endYear = candidateYear;
          endMonth = candidateMonth;
        }
      }

      if (compareYearMonth(startYear, startMonth, endYear, endMonth) <= 0) {
        const dueMonths = getYearMonthRange(startYear, startMonth, endYear, endMonth);
        await prisma.todo.createMany({
          data: dueMonths.map(({ year, month }) => ({
            user_id: user,
            type: "EXPENSE",
            origin: "RECURRENT",
            status: "OPEN",
            due_year: year,
            due_month: month,
            title: recurrentExpense.description?.trim() || "Manual recurrent expense",
            description: recurrentExpense.description,
            amount: recurrentExpense.amount,
            account_id: accountId,
            recurrent_expense_id: recurrentExpense.id,
          })),
          skipDuplicates: true,
        });
      }
    }

    if (recurrentExpense.status === "ACTIVE" && recurrentExpense.automated && startMonthDate) {
      const startYear = startMonthDate.getUTCFullYear();
      const startMonth = startMonthDate.getUTCMonth() + 1;

      let endYear = currentYear;
      let endMonth = currentMonth;

      if (endMonthDate) {
        const endYearCandidate = endMonthDate.getUTCFullYear();
        const endMonthCandidate = endMonthDate.getUTCMonth() + 1;
        if (compareYearMonth(endYearCandidate, endMonthCandidate, endYear, endMonth) < 0) {
          endYear = endYearCandidate;
          endMonth = endMonthCandidate;
        }
      }

      if (compareYearMonth(startYear, startMonth, endYear, endMonth) <= 0) {
        let runYear = startYear;
        let runMonth = startMonth;

        while (compareYearMonth(runYear, runMonth, endYear, endMonth) <= 0) {
          const monthRecord = await prisma.month.upsert({
            where: {
              year_month: {
                year: runYear,
                month: runMonth,
              },
            },
            update: {},
            create: {
              year: runYear,
              month: runMonth,
            },
          });

          const result = await prisma.$transaction(async (tx) => {
            const existingRun = await tx.recurrentExpenseRun.findUnique({
              where: {
                recurrent_expense_month: {
                  recurrent_expense_id: recurrentExpense.id,
                  month_id: monthRecord.id,
                },
              },
            });

            if (existingRun?.status === "APPLIED") {
              return false;
            }

            if (existingRun) {
              await tx.recurrentExpenseRun.update({
                where: { id: existingRun.id },
                data: {
                  status: "FAILED",
                  processing_error: null,
                  expense_id: null,
                },
              });
            } else {
              await tx.recurrentExpenseRun.create({
                data: {
                  recurrent_expense_id: recurrentExpense.id,
                  month_id: monthRecord.id,
                  status: "FAILED",
                },
              });
            }

            const expense = await tx.expense.create({
              data: {
                account_id: accountId,
                month_id: monthRecord.id,
                amount: recurrentExpense.amount,
                analytics_amount: recurrentExpense.analytics_amount ?? recurrentExpense.amount,
                description: recurrentExpense.description,
                kind: recurrentExpense.kind,
                status: "COMPLETED",
                processed_at: new Date(),
              },
            });

            await tx.account.update({
              where: { id: accountId },
              data: { balance: { decrement: recurrentExpense.amount } },
            });

            await tx.recurrentExpenseRun.update({
              where: {
                recurrent_expense_month: {
                  recurrent_expense_id: recurrentExpense.id,
                  month_id: monthRecord.id,
                },
              },
              data: {
                status: "APPLIED",
                expense_id: expense.id,
                processing_error: null,
              },
            });

            return true;
          });

          if (result) {
            appliedCount += 1;
            affectedMonthIds.add(monthRecord.id);
          }

          const next = getNextYearMonth(runYear, runMonth);
          runYear = next.year;
          runMonth = next.month;
        }

        if (appliedCount > 0) {
          const next = getNextYearMonth(endYear, endMonth);
          const lastAppliedMonth = await prisma.month.findUnique({
            where: {
              year_month: {
                year: endYear,
                month: endMonth,
              },
            },
          });

          await prisma.recurrentExpense.update({
            where: { id: recurrentExpense.id },
            data: {
              last_applied_month_id: lastAppliedMonth?.id,
              next_run_year: next.year,
              next_run_month: next.month,
            },
          });
        }
      }
    }

    for (const monthId of affectedMonthIds) {
      await recalculateMonthSnapshot(accountId, monthId);
    }

    return NextResponse.json(
      {
        recurrentExpense,
        backfilled_months_applied: appliedCount,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", details: error },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error: "Failed to create recurrent expense",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

export function OPTIONS() {
  return NextResponse.json(
    {},
    {
      status: 405,
      headers: {
        Allow: "GET, POST",
      },
    }
  );
}
