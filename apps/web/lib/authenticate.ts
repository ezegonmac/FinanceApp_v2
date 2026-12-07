import { createHash, timingSafeEqual } from "node:crypto";
import { prisma } from "@repo/db";
import { env } from "./env";
import { hashPassword, verifyPassword } from "./password";

export type AuthenticatedUser = { id: string; email: string };

// AUT-008 Emails are stored trimmed and in lowercase.
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function safeEqual(a: string, b: string): boolean {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

// A real hash with the normal parameters, verified against when the email is
// unknown so the response time does not reveal whether an email exists.
let dummyHash: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword("not-a-real-password");
  return dummyHash;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: string }).code === "P2002"
  );
}

function toAuthenticated(user: { id: number; email: string }): AuthenticatedUser {
  return { id: String(user.id), email: user.email };
}

// AUT-008 First login with the configured initial credentials creates the
// administrator, only while no user exists.
async function createInitialAdmin(
  email: string,
  password: string,
): Promise<AuthenticatedUser | null> {
  const initialEmail = env.AUTH_USER_EMAIL;
  const initialPassword = env.AUTH_USER_PASSWORD;
  if (!initialEmail || !initialPassword) return null;
  // Compare both values before returning so timing does not reveal which failed.
  const emailMatches = safeEqual(email, normalizeEmail(initialEmail));
  const passwordMatches = safeEqual(password, initialPassword);
  if (!emailMatches || !passwordMatches) return null;
  if ((await prisma.user.count()) > 0) return null;

  try {
    const user = await prisma.user.create({
      data: {
        email,
        password_hash: await hashPassword(password),
        role: "ADMIN",
      },
    });
    return toAuthenticated(user);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // A simultaneous first login created the user. Verify against the stored hash.
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing && (await verifyPassword(password, existing.password_hash))) {
      return toAuthenticated(existing);
    }
    return null;
  }
}

// AUT-001 Credential Login
// AUT-007 Password Storage
// AUT-008 User Records and Initial Administrator
export async function authenticate(
  rawEmail: string,
  password: string,
): Promise<AuthenticatedUser | null> {
  const email = normalizeEmail(rawEmail);
  const user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    return (await verifyPassword(password, user.password_hash))
      ? toAuthenticated(user)
      : null;
  }

  const created = await createInitialAdmin(email, password);
  if (created) return created;

  await verifyPassword(password, await getDummyHash());
  return null;
}
