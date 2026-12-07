import { NextResponse } from "next/server";
import { prisma } from "@repo/db";
import { auth } from "./auth";

// AUT-001 Session identifies the user
// Returns the numeric id of the signed-in user. Throws when there is no valid
// session, so callers never run user-scoped work for an anonymous request.
export async function requireUserId(): Promise<number> {
  const session = await auth();
  const id = Number(session?.user?.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("Unauthorized");
  }
  return id;
}

export type CurrentUser = { id: number; email: string; role: "ADMIN" | "USER" };

// ADM-005 Administrator-Only Access
// Loads the signed-in user from the database, so the role is always current.
// Returns null without a session or when the user no longer exists.
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth();
  const id = Number(session?.user?.id);
  if (!Number.isInteger(id) || id <= 0) return null;
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, role: true },
  });
  return user ?? null;
}

// ADM-005 The role comes from the database on every check, not from the
// session token, so a role change applies immediately.
export async function isAdmin(): Promise<boolean> {
  const user = await getCurrentUser();
  return user?.role === "ADMIN";
}

// ADM-005 For route handlers: returns a 403 response unless the caller is an
// administrator, otherwise null.
export async function denyUnlessAdmin(): Promise<NextResponse | null> {
  if (await isAdmin()) return null;
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}
