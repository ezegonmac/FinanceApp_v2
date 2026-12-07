import { prisma } from "@repo/db";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ownedBy, userIdOrResponse } from "@/app/api/_lib/ownership";

export const dynamic = "force-dynamic"; // recommended with Prisma

const accountSchema = z.object({
  name: z.string().min(1),
  description: z.string().nullable().optional(),
  icon: z.string().nullable().optional(),
  balance: z.number().nonnegative().optional(),
});

// GET /api/accounts
// ACC-002 List Accounts
// AUT-009 Data Isolation Per User
export async function GET() {
  const user = await userIdOrResponse();
  if (user instanceof Response) return user;
  try {
    const accounts = await prisma.account.findMany({ where: ownedBy(user) });

    return NextResponse.json(accounts, { status: 200 });
  } catch (error) {
    console.error("GET /api/accounts error:", error);
    return NextResponse.json(
      { error: "Failed to fetch accounts" },
      { status: 500 }
    );
  }
}

// POST /api/accounts
// ACC-001 Create an Account
// ACC-007 Validation Error Reporting
// AUT-009 Data Isolation Per User
export async function POST(request: Request) {
  const user = await userIdOrResponse();
  if (user instanceof Response) return user;
  try {
    const body = await request.json();

    // validation
    const parsed = accountSchema.parse(body);
    const newAccount = await prisma.account.create({
      data: {
        name: parsed.name,
        description: parsed.description ?? undefined,
        icon: parsed.icon ?? undefined,
        balance: parsed.balance ?? 0,
        user_id: user,
      },
    });

    return NextResponse.json(newAccount, { status: 201 });

  } catch (error) {
    console.error("POST /api/accounts error:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.errors },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create account" },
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