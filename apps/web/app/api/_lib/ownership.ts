import { NextResponse } from "next/server";
import { prisma } from "@repo/db";
import { requireUserId } from "@/lib/currentUser";

// AUT-009 Data Isolation Per User
//
// Personal data is owned through the account: `Account`, `MonthBudget` and
// `Todo` carry `user_id`, and every other personal record is scoped through its
// account. Use these helpers in every route, page and server function that reads
// or writes personal data, so the rule is written in one place.

/**
 * Returns the signed-in user's id, or a 401 response when there is no session.
 *
 *   const user = await userIdOrResponse();
 *   if (user instanceof Response) return user;
 */
export async function userIdOrResponse(): Promise<number | NextResponse> {
  try {
    return await requireUserId();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

/** The same 404 for a record that does not exist and one owned by someone else. */
export function notFoundResponse(entity: string): NextResponse {
  return NextResponse.json({ error: `${entity} not found` }, { status: 404 });
}

// Filters. Each returns the `where` fragment that limits a query to one user.

/** For `Account`, `MonthBudget` and `Todo`, which store the owner. */
export const ownedBy = (userId: number) => ({ user_id: userId });

/** For models with one `account` relation: Income, Expense, Recurrent*, Investment, MonthSnapshot. */
export const viaAccount = (userId: number) => ({ account: { user_id: userId } });

/** For Transaction and RecurrentTransaction: both accounts must belong to the user. */
export const viaTransactionAccounts = (userId: number) => ({
  from_account: { user_id: userId },
  to_account: { user_id: userId },
});

/** Returns the account when it belongs to the user, otherwise null. */
export async function findOwnAccount(userId: number, accountId: number) {
  return prisma.account.findFirst({ where: { id: accountId, user_id: userId } });
}

/** True only when every account id exists and belongs to the user. */
export async function ownsAllAccounts(
  userId: number,
  accountIds: number[],
): Promise<boolean> {
  const unique = [...new Set(accountIds)];
  if (unique.length === 0) return true;
  const count = await prisma.account.count({
    where: { id: { in: unique }, user_id: userId },
  });
  return count === unique.length;
}
