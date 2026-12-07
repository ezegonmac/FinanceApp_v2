import { prisma } from "@repo/db";
import { NextResponse } from "next/server";
import { ownedBy, userIdOrResponse } from "@/app/api/_lib/ownership";

export const dynamic = "force-dynamic";

// GET /api/metrics/balances
// MET-001 Account Balances
export async function GET() {
  const user = await userIdOrResponse();
  if (user instanceof Response) return user;
  try {
    const accounts = await prisma.account.findMany({
      where: { active: true, ...ownedBy(user) },
      select: { id: true, name: true, balance: true },
      orderBy: { name: "asc" },
    });

    const total = accounts.reduce((sum, a) => sum + Number(a.balance), 0);

    return NextResponse.json({ accounts, total }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch balances" }, { status: 500 });
  }
}
