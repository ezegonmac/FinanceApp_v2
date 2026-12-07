import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock("./auth", () => ({ auth: mocks.auth }));

import { requireUserId } from "./currentUser";

// AUT-001 Session identifies the user
describe("requireUserId", () => {
  beforeEach(() => mocks.auth.mockReset());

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
