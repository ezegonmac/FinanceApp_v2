import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

// AUT-007 Password Storage
describe("password hashing", () => {
  it("verifies the right password", async () => {
    const hash = await hashPassword("correct horse");
    expect(await verifyPassword("correct horse", hash)).toBe(true);
  });

  it("rejects a wrong password", async () => {
    const hash = await hashPassword("correct horse");
    expect(await verifyPassword("wrong horse", hash)).toBe(false);
  });

  it("stores a salted hash, not the password", async () => {
    const hash = await hashPassword("correct horse");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(hash).not.toContain("correct horse");
  });

  it("produces different hashes for the same password", async () => {
    const a = await hashPassword("same password");
    const b = await hashPassword("same password");
    expect(a).not.toBe(b);
    expect(await verifyPassword("same password", a)).toBe(true);
    expect(await verifyPassword("same password", b)).toBe(true);
  });

  it.each([
    "",
    "plain text password",
    "scrypt$1$2$3",
    "scrypt$x$8$1$AAAA$AAAA",
    "scrypt$16384$8$1$$",
    "bcrypt$16384$8$1$AAAA$AAAA",
  ])("returns false for a malformed stored value: %s", async (stored) => {
    expect(await verifyPassword("anything", stored)).toBe(false);
  });
});
