import {
  type ScryptOptions,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

/**
 * Staff passwords. Node-only, and deliberately kept out of ./session.ts so
 * the Edge middleware can import session handling without pulling `node:*`
 * in with it.
 *
 * scrypt rather than bcrypt or argon2 because it is in the standard library:
 * one less dependency to keep patched on a machine that may sit in a learning
 * centre for years without anyone running `npm audit`.
 */

// promisify loses the overload that takes options, so the shape is restated.
const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
) => Promise<Buffer>;

/** Deliberately slow. ~100ms on an M1, which no one notices once per login. */
const COST = 2 ** 16;
const BLOCK_SIZE = 8;
const PARALLEL = 1;
const KEY_BYTES = 32;
const SALT_BYTES = 16;

/**
 * `scrypt$N$r$p$salt$key`, all base64url. The parameters travel with the hash
 * so raising the cost later does not lock out everyone hashed before it.
 */
export async function hashPassword(plain: string): Promise<string> {
  if (plain === "") throw new Error("Refusing to hash an empty password.");
  const salt = randomBytes(SALT_BYTES);
  const key = (await scryptAsync(plain, salt, KEY_BYTES, {
    N: COST,
    r: BLOCK_SIZE,
    p: PARALLEL,
    // scrypt needs memory proportional to N·r·128; the default cap is below
    // what N = 65536 wants, so it is raised to match rather than lowering N.
    maxmem: 256 * COST * BLOCK_SIZE,
  }));
  return [
    "scrypt",
    COST,
    BLOCK_SIZE,
    PARALLEL,
    salt.toString("base64url"),
    key.toString("base64url"),
  ].join("$");
}

/**
 * Whether a password matches a stored hash. False — never a throw — for a
 * hash that is malformed, truncated or from another scheme, so a corrupt row
 * denies access rather than crashing the login route.
 */
export async function verifyPassword(
  plain: string,
  stored: string,
): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const [, costText, blockText, parallelText, saltText, keyText] = parts;
  const cost = Number(costText);
  const blockSize = Number(blockText);
  const parallel = Number(parallelText);
  if (
    !Number.isInteger(cost) ||
    !Number.isInteger(blockSize) ||
    !Number.isInteger(parallel) ||
    cost < 2 ||
    // A hash claiming an enormous cost would otherwise hang the login route
    // for as long as the attacker who wrote it liked.
    cost > 2 ** 20 ||
    blockSize < 1 ||
    blockSize > 64 ||
    parallel < 1 ||
    parallel > 16
  ) {
    return false;
  }

  let salt: Buffer;
  let expected: Buffer;
  try {
    salt = Buffer.from(saltText, "base64url");
    expected = Buffer.from(keyText, "base64url");
  } catch {
    return false;
  }
  if (salt.length === 0 || expected.length === 0) return false;

  let actual: Buffer;
  try {
    actual = (await scryptAsync(plain, salt, expected.length, {
      N: cost,
      r: blockSize,
      p: parallel,
      maxmem: 256 * cost * blockSize,
    }));
  } catch {
    return false;
  }

  return timingSafeEqual(actual, expected);
}

/**
 * The password the first super admin is seeded with. Throwing when it is
 * unset is deliberate and predates user accounts: an unset admin password
 * must stop the panel, never open it.
 */
export function seedPassword(): string {
  const value = process.env.ADMIN_PASSWORD;
  if (!value) {
    throw new Error("ADMIN_PASSWORD is not set — see .env.example");
  }
  return value;
}

/**
 * A password for a new teacher, shown once to the super admin to pass on.
 * Base64url of 12 random bytes: 96 bits, and nothing to mistype between
 * similar glyphs because it is never read aloud from a screen under pressure
 * — it is copied.
 */
export function generatePassword(): string {
  return randomBytes(12).toString("base64url");
}
