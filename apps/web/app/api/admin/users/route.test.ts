import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const mocks = vi.hoisted(() => ({
  denyUnlessAdmin: vi.fn(),
  findMany: vi.fn(),
  create: vi.fn(),
}));

vi.mock("@/lib/currentUser", () => ({ denyUnlessAdmin: mocks.denyUnlessAdmin }));
vi.mock("@repo/db", () => ({
  prisma: { user: { findMany: mocks.findMany, create: mocks.create } },
}));

import { GET, OPTIONS, POST } from "./route";
import { verifyPassword } from "@/lib/password";

const forbidden = () => NextResponse.json({ error: "Forbidden" }, { status: 403 });

function post(body: unknown) {
  return new Request("http://localhost/api/admin/users", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

const valid = { email: "New.User@Example.com", password: "long-enough-1", role: "USER" };

beforeEach(() => {
  Object.values(mocks).forEach((m) => m.mockReset());
  mocks.denyUnlessAdmin.mockResolvedValue(null);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

// AUT-010 Administrator User Management
describe("GET /api/admin/users", () => {
  it("lists users and selects no password hash", async () => {
    const rows = [
      { id: 1, email: "a@x.com", role: "ADMIN", created_at: new Date("2026-01-01") },
    ];
    mocks.findMany.mockResolvedValue(rows);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toHaveLength(1);
    const args = mocks.findMany.mock.calls[0]?.[0];
    expect(args.select).toEqual({ id: true, email: true, role: true, created_at: true });
    expect(args.select.password_hash).toBeUndefined();
  });

  it("returns 403 for a non-administrator", async () => {
    mocks.denyUnlessAdmin.mockResolvedValue(forbidden());
    const response = await GET();
    expect(response.status).toBe(403);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});

describe("POST /api/admin/users", () => {
  it("creates a user with a lowercase email, a hashed password and the chosen role", async () => {
    mocks.create.mockImplementation(async ({ data }) => ({
      id: 2,
      email: data.email,
      role: data.role,
      created_at: new Date(),
    }));
    const response = await POST(post({ ...valid, role: "ADMIN" }));
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.email).toBe("new.user@example.com");
    expect(body.role).toBe("ADMIN");
    expect(JSON.stringify(body)).not.toContain("password");

    const data = mocks.create.mock.calls[0]?.[0].data;
    expect(data.password_hash.startsWith("scrypt$")).toBe(true);
    expect(data.password_hash).not.toContain(valid.password);
    expect(await verifyPassword(valid.password, data.password_hash)).toBe(true);
    expect(mocks.create.mock.calls[0]?.[0].select.password_hash).toBeUndefined();
  });

  it("returns 409 for a duplicate email", async () => {
    mocks.create.mockRejectedValue(Object.assign(new Error("dup"), { code: "P2002" }));
    const response = await POST(post(valid));
    expect(response.status).toBe(409);
    expect((await response.json()).error).toBe("Email already in use");
  });

  it.each([
    ["invalid email", { ...valid, email: "not-an-email" }],
    ["short password", { ...valid, password: "1234567" }],
    ["too long password", { ...valid, password: "x".repeat(129) }],
    ["unknown role", { ...valid, role: "OWNER" }],
    ["missing role", { email: valid.email, password: valid.password }],
  ])("returns 400 for %s and creates nothing", async (_name, body) => {
    const response = await POST(post(body));
    expect(response.status).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("accepts an 8 character password and a 128 character password", async () => {
    mocks.create.mockResolvedValue({ id: 3, email: "a@x.com", role: "USER", created_at: new Date() });
    expect((await POST(post({ ...valid, password: "12345678" }))).status).toBe(201);
    expect((await POST(post({ ...valid, password: "x".repeat(128) }))).status).toBe(201);
  });

  it("returns 403 for a non-administrator and creates nothing", async () => {
    mocks.denyUnlessAdmin.mockResolvedValue(forbidden());
    const response = await POST(post(valid));
    expect(response.status).toBe(403);
    expect(mocks.create).not.toHaveBeenCalled();
  });
});

describe("OPTIONS /api/admin/users", () => {
  it("returns 405 with an Allow header", () => {
    const response = OPTIONS();
    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("GET, POST, OPTIONS");
  });
});
