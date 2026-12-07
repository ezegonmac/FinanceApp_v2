import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  findUnique: vi.fn(),
}));
vi.mock("./auth", () => ({ auth: mocks.auth }));
vi.mock("@repo/db", () => ({
  prisma: { user: { findUnique: mocks.findUnique } },
}));

import {
  denyUnlessAdmin,
  getCurrentUser,
  isAdmin,
  requireUserId,
} from "./currentUser";

beforeEach(() => {
  mocks.auth.mockReset();
  mocks.findUnique.mockReset();
});

// AUT-001 Session identifies the user
describe("requireUserId", () => {
  it("returns the numeric id from the session", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "7" } });
    expect(await requireUserId()).toBe(7);
  });

  it("throws without a session", async () => {
    mocks.auth.mockResolvedValue(null);
    await expect(requireUserId()).rejects.toThrow("Unauthorized");
  });

  it("throws when the id is not a positive integer", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "abc" } });
    await expect(requireUserId()).rejects.toThrow("Unauthorized");
  });
});

// ADM-005 Administrator-Only Access
describe("administrator check", () => {
  it("allows an administrator", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "1" } });
    mocks.findUnique.mockResolvedValue({ id: 1, email: "a@x.com", role: "ADMIN" });
    expect(await isAdmin()).toBe(true);
    expect(await denyUnlessAdmin()).toBeNull();
  });

  it("refuses a regular user with a 403", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "2" } });
    mocks.findUnique.mockResolvedValue({ id: 2, email: "u@x.com", role: "USER" });
    expect(await isAdmin()).toBe(false);
    const denied = await denyUnlessAdmin();
    expect(denied?.status).toBe(403);
    expect(await denied?.json()).toEqual({ error: "Forbidden" });
  });

  it("refuses when there is no session and does not query the database", async () => {
    mocks.auth.mockResolvedValue(null);
    expect(await getCurrentUser()).toBeNull();
    expect(await isAdmin()).toBe(false);
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("refuses a user that no longer exists", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "9" } });
    mocks.findUnique.mockResolvedValue(null);
    expect(await isAdmin()).toBe(false);
    expect((await denyUnlessAdmin())?.status).toBe(403);
  });

  it("takes the role from the database, not from the session", async () => {
    // The session claims admin, the database says user (a demotion).
    mocks.auth.mockResolvedValue({ user: { id: "3", role: "ADMIN" } });
    mocks.findUnique.mockResolvedValue({ id: 3, email: "d@x.com", role: "USER" });
    expect(await isAdmin()).toBe(false);
    expect(mocks.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 3 } }),
    );
  });
});
