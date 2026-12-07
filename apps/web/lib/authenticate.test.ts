import { beforeEach, describe, expect, it, vi } from "vitest";

type FakeUser = {
  id: number;
  email: string;
  password_hash: string;
  role: "ADMIN" | "USER";
};

const mocks = vi.hoisted(() => ({
  users: [] as FakeUser[],
  env: {
    AUTH_SECRET: "secret",
    AUTH_USER_EMAIL: undefined as string | undefined,
    AUTH_USER_PASSWORD: undefined as string | undefined,
  },
}));

vi.mock("./env", () => ({ env: mocks.env }));

vi.mock("@repo/db", () => ({
  prisma: {
    user: {
      findUnique: async ({ where }: { where: { email: string } }) =>
        mocks.users.find((u) => u.email === where.email) ?? null,
      count: async () => mocks.users.length,
      create: async ({
        data,
      }: {
        data: Omit<FakeUser, "id">;
      }): Promise<FakeUser> => {
        if (mocks.users.some((u) => u.email === data.email)) {
          throw Object.assign(new Error("Unique constraint"), { code: "P2002" });
        }
        const user = { id: mocks.users.length + 1, ...data };
        mocks.users.push(user);
        return user;
      },
    },
  },
}));

import { authenticate } from "./authenticate";
import { hashPassword } from "./password";

async function addUser(email: string, password: string, role: FakeUser["role"] = "USER") {
  mocks.users.push({
    id: mocks.users.length + 1,
    email,
    password_hash: await hashPassword(password),
    role,
  });
}

beforeEach(() => {
  mocks.users.length = 0;
  mocks.env.AUTH_USER_EMAIL = undefined;
  mocks.env.AUTH_USER_PASSWORD = undefined;
});

// AUT-001 Credential Login
describe("authenticate with stored users", () => {
  it("accepts the right password and returns the user id as a string", async () => {
    await addUser("owner@example.com", "right-password");
    expect(await authenticate("owner@example.com", "right-password")).toEqual({
      id: "1",
      email: "owner@example.com",
    });
  });

  it("rejects a wrong password", async () => {
    await addUser("owner@example.com", "right-password");
    expect(await authenticate("owner@example.com", "wrong")).toBeNull();
  });

  it("rejects an unknown email", async () => {
    await addUser("owner@example.com", "right-password");
    expect(await authenticate("other@example.com", "right-password")).toBeNull();
  });

  it("treats the email case-insensitively and ignores surrounding spaces", async () => {
    await addUser("owner@example.com", "right-password");
    expect(await authenticate("  Owner@Example.COM ", "right-password")).toEqual({
      id: "1",
      email: "owner@example.com",
    });
  });
});

// AUT-008 User Records and Initial Administrator
describe("initial administrator", () => {
  beforeEach(() => {
    mocks.env.AUTH_USER_EMAIL = "Admin@Example.com";
    mocks.env.AUTH_USER_PASSWORD = "initial-password";
  });

  it("creates an administrator with a hashed password on the first login", async () => {
    const result = await authenticate("admin@example.com", "initial-password");
    expect(result).toEqual({ id: "1", email: "admin@example.com" });
    expect(mocks.users).toHaveLength(1);
    expect(mocks.users[0]?.role).toBe("ADMIN");
    expect(mocks.users[0]?.password_hash.startsWith("scrypt$")).toBe(true);
    expect(mocks.users[0]?.password_hash).not.toContain("initial-password");
  });

  it("signs the administrator in again using the stored hash", async () => {
    await authenticate("admin@example.com", "initial-password");
    expect(await authenticate("admin@example.com", "initial-password")).toEqual({
      id: "1",
      email: "admin@example.com",
    });
    expect(mocks.users).toHaveLength(1);
  });

  it("rejects wrong initial credentials and creates no user", async () => {
    expect(await authenticate("admin@example.com", "wrong")).toBeNull();
    expect(await authenticate("someone@example.com", "initial-password")).toBeNull();
    expect(mocks.users).toHaveLength(0);
  });

  it("ignores the configured credentials once a user exists", async () => {
    await addUser("someone@example.com", "their-password");
    expect(await authenticate("admin@example.com", "initial-password")).toBeNull();
    expect(mocks.users).toHaveLength(1);
  });

  it("only the stored password works after it differs from the configured one", async () => {
    await addUser("admin@example.com", "changed-password", "ADMIN");
    expect(await authenticate("admin@example.com", "initial-password")).toBeNull();
    expect(await authenticate("admin@example.com", "changed-password")).not.toBeNull();
  });

  it("rejects every login when no initial credentials are configured", async () => {
    mocks.env.AUTH_USER_EMAIL = undefined;
    mocks.env.AUTH_USER_PASSWORD = undefined;
    expect(await authenticate("admin@example.com", "initial-password")).toBeNull();
    expect(mocks.users).toHaveLength(0);
  });

  it("creates exactly one user for simultaneous first logins", async () => {
    const [a, b] = await Promise.all([
      authenticate("admin@example.com", "initial-password"),
      authenticate("admin@example.com", "initial-password"),
    ]);
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(mocks.users).toHaveLength(1);
  });
});
