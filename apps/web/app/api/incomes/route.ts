import { prisma } from "@repo/db";
import { NextResponse } from "next/server";
import { userIdOrResponse, viaAccount } from "@/app/api/_lib/ownership";

export const dynamic = "force-dynamic"; // recommended with Prisma

// GET /api/incomes
// AUT-009 Data Isolation Per User
export async function GET() {
  const user = await userIdOrResponse();
  if (user instanceof Response) return user;
  try {
    const incomes = await prisma.income.findMany({ where: viaAccount(user) });

    return NextResponse.json(incomes, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch incomes" },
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
        Allow: "GET",
      },
    }
  );
}