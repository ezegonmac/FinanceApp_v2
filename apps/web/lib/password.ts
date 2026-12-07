import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// AUT-007 Password Storage
// Stored format: scrypt$<N>$<r>$<p>$<salt base64>$<hash base64>
// The parameters are stored with the hash so they can be raised later without
// invalidating existing hashes.

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

function deriveKey(
  password: string,
  salt: Buffer,
  n: number,
  r: number,
  p: number,
  keyLength: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // maxmem is raised so larger N values stored in the future still verify.
    scrypt(
      password,
      salt,
      keyLength,
      { N: n, r, p, maxmem: 256 * n * r },
      (error, derived) => (error ? reject(error) : resolve(derived)),
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const derived = await deriveKey(
    password,
    salt,
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    KEY_LENGTH,
  );
  return [
    "scrypt",
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString("base64"),
    derived.toString("base64"),
  ].join("$");
}

// Returns false (never throws) for a wrong password or a malformed stored value.
export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  try {
    const parts = stored.split("$");
    if (parts.length !== 6) return false;
    const [scheme, nText, rText, pText, saltText, hashText] = parts as [
      string,
      string,
      string,
      string,
      string,
      string,
    ];
    if (scheme !== "scrypt") return false;
    const n = Number(nText);
    const r = Number(rText);
    const p = Number(pText);
    if (![n, r, p].every((v) => Number.isInteger(v) && v > 0)) return false;
    const salt = Buffer.from(saltText, "base64");
    const expected = Buffer.from(hashText, "base64");
    if (salt.length === 0 || expected.length === 0) return false;
    const actual = await deriveKey(password, salt, n, r, p, expected.length);
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
