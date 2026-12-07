import { prisma } from "@repo/db";
import { NextResponse } from "next/server";
import { z } from "zod";
import { denyUnlessAdmin } from "@/lib/currentUser";
import { normalizeEmail } from "@/lib/email";
import { hashPassword } from "@/lib/password";

export const dynamic = "force-dynamic"; // recommended with Prisma

// The password hash is never selected, so it cannot leak into a response.
const publicUserSelect = {
  id: true,
  email: true,
  role: true,
  created_at: true,
} as const;

const createUserSchema = z.object({
  email: z.string().trim().email(),
  // The upper bound limits the work scrypt does for one request.
  password: z.string().min(8).max(128),
  role: z.enum(["USER", "ADMIN"]),
});

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: string }).code === "P2002"
  );
}

// GET /api/admin/users
// AUT-010 Administrator User Management
// ADM-005 Administrator-Only Access
export async function GET() {
  const denied = await denyUnlessAdmin();
  if (denied) return denied;
  try {
    const users = await prisma.user.findMany({
      select: publicUserSelect,
      orderBy: { id: "asc" },
    });
    return NextResponse.json(users, { status: 200 });
  } catch (error) {
    console.error("GET /api/admin/users error:", error);
    return NextResponse.json(
      { error: "Failed to fetch users" },
      { status: 500 },
    );
  }
}

// POST /api/admin/users
// AUT-010 Administrator User Management
// ADM-005 Administrator-Only Access
export async function POST(request: Request) {
  const denied = await denyUnlessAdmin();
  if (denied) return denied;
  try {
    const body = await request.json();
    const parsed = createUserSchema.parse(body);
    const user = await prisma.user.create({
      data: {
        email: normalizeEmail(parsed.email),
        // AUT-007 Password Storage
        password_hash: await hashPassword(parsed.password),
        role: parsed.role,
      },
      select: publicUserSelect,
    });
    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.issues },
        { status: 400 },
      );
    }
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: "Email already in use" },
        { status: 409 },
      );
    }
    console.error("POST /api/admin/users error:", error);
    return NextResponse.json(
      { error: "Failed to create user" },
      { status: 500 },
    );
  }
}

export function OPTIONS() {
  return NextResponse.json(
    {},
    {
      status: 405,
      headers: {
        Allow: "GET, POST, OPTIONS",
      },
    },
  );
}
