import { prisma } from "@repo/db";
import { getEuropeMadridDateParts } from "@repo/utils";
import { NextResponse } from "next/server";
import { z } from "zod";
import { recalculateMonthSnapshot } from "@/app/api/_lib/snapshots/recalculateMonthSnapshot";
import { notFoundResponse, ownsAllAccounts, userIdOrResponse, viaTransactionAccounts } from "@/app/api/_lib/ownership";

export const dynamic = "force-dynamic"; // recommended with Prisma

const transactionSchema = z.object({
    amount: z.number().nonnegative(),
    description: z.string().optional(),
  automated: z.boolean().optional(),
  year: z.number().int(),
  month: z.number().int().min(1).max(12),
    from_account_id: z.number(),
    to_account_id: z.number(),
    status: z.enum(["PENDING", "COMPLETED", "CANCELLED"]).default("PENDING"),
});

// GET /api/transactions
// AUT-009 Data Isolation Per User
export async function GET() {
  const user = await userIdOrResponse();
  if (user instanceof Response) return user;
  try {
    const transactions = await prisma.transaction.findMany({
      where: viaTransactionAccounts(user),
    });
    return NextResponse.json(transactions, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch transactions" },
      { status: 500 }
    );
  }
}

// POST /api/transactions
// LED-003 Create a Transaction (Transfer)
// LED-010 Balance Mutation Semantics
// LED-011 MonthSnapshot Aggregation
// AUT-009 Data Isolation Per User
export async function POST(request: Request) {
  const user = await userIdOrResponse();
  if (user instanceof Response) return user;
  try {
    const body = await request.json();
    // Validate incoming request
    const parsed = transactionSchema.parse(body);
    if (!(await ownsAllAccounts(user, [parsed.from_account_id, parsed.to_account_id]))) {
      return notFoundResponse("Account");
    }

    const automated = parsed.automated ?? true;

    if (!automated) {
      const todo = await prisma.todo.create({
        data: {
          user_id: user,
          type: "TRANSACTION",
          origin: "MANUAL",
          status: "OPEN",
          due_year: parsed.year,
          due_month: parsed.month,
          title: parsed.description ?? "Manual transfer",
          description: parsed.description ?? null,
          amount: parsed.amount,
          from_account_id: parsed.from_account_id,
          to_account_id: parsed.to_account_id,
        },
      });

      return NextResponse.json(todo, { status: 201 });
    }

    const monthRecord = await prisma.month.upsert({
      where: {
        year_month: {
          year: parsed.year,
          month: parsed.month,
        },
      },
      update: {},
      create: {
        year: parsed.year,
        month: parsed.month,
      },
    });

    const { year: currentYear, month: currentMonth } = getEuropeMadridDateParts();

    // Check if the month corresponds to current month
    const isCurrentMonth =
      monthRecord.year === currentYear && monthRecord.month === currentMonth;

    // Check if the month corresponds to a previous month
    const isPreviousMonth =
      monthRecord.year < currentYear ||
      (monthRecord.year === currentYear && monthRecord.month < currentMonth);

    const isEffectiveNow = isCurrentMonth || isPreviousMonth;

    let newTransaction;
    if (isEffectiveNow) {
      // Apply balances immediately in a transaction
      newTransaction = await prisma.$transaction(async (tx) => {
        const transaction = await tx.transaction.create({
          data: {
            from_account_id: parsed.from_account_id,
            to_account_id: parsed.to_account_id,
            amount: parsed.amount,
            description: parsed.description,
            month_id: monthRecord.id,
            status: "COMPLETED",
          },
        });

        await tx.account.update({
          where: { id: parsed.from_account_id },
          data: { balance: { decrement: parsed.amount } },
        });

        await tx.account.update({
          where: { id: parsed.to_account_id },
          data: { balance: { increment: parsed.amount } },
        });

        return transaction;
      });

      // Recalculate snapshots for both accounts after a COMPLETED transaction
      await recalculateMonthSnapshot(parsed.from_account_id, monthRecord.id);
      await recalculateMonthSnapshot(parsed.to_account_id, monthRecord.id);
    } else {
      // Future transaction, keep pending
      newTransaction = await prisma.transaction.create({
        data: {
          from_account_id: parsed.from_account_id,
          to_account_id: parsed.to_account_id,
          amount: parsed.amount,
          description: parsed.description,
          month_id: monthRecord.id,
          status: "PENDING",
        },
      });
    }

    return NextResponse.json(newTransaction, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to create transaction" },
      { status: 500 }
    );
  }
}

// Handle unsupported methods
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