import { afterEach, describe, expect, it } from "vitest";
import {
  generatePassword,
  hashPassword,
  seedPassword,
  verifyPassword,
} from "./password";

/**
 * Staff passwords are the only secret this system stores. The two properties
 * that matter: a right password verifies, and nothing else does — including a
 * hash that has been tampered with, truncated, or made up.
 */

const original = process.env.ADMIN_PASSWORD;
afterEach(() => {
  if (original === undefined) delete process.env.ADMIN_PASSWORD;
  else process.env.ADMIN_PASSWORD = original;
});

describe("hashPassword", () => {
  it("round-trips the password it was given", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(await verifyPassword("correct horse battery staple", hash)).toBe(true);
  });

  it("never stores the password itself", async () => {
    const hash = await hashPassword("hunter2");
    expect(hash).not.toContain("hunter2");
  });

  it("salts, so the same password hashes differently every time", async () => {
    const a = await hashPassword("same");
    const b = await hashPassword("same");
    expect(a).not.toBe(b);
    // Both still verify: the salt travels with the hash.
    expect(await verifyPassword("same", a)).toBe(true);
    expect(await verifyPassword("same", b)).toBe(true);
  });

  it("writes its parameters into the hash, so the cost can be raised later", async () => {
    const hash = await hashPassword("x");
    const [scheme, cost, blockSize, parallel, salt, key] = hash.split("$");
    expect(scheme).toBe("scrypt");
    expect(Number(cost)).toBeGreaterThanOrEqual(2 ** 14);
    expect(Number(blockSize)).toBeGreaterThan(0);
    expect(Number(parallel)).toBeGreaterThan(0);
    expect(salt.length).toBeGreaterThan(0);
    expect(key.length).toBeGreaterThan(0);
  });

  it("refuses an empty password rather than hashing one", async () => {
    await expect(hashPassword("")).rejects.toThrow(/empty password/i);
  });

  it("handles a password that is not plain ASCII", async () => {
    const hash = await hashPassword("паролʼ-жуда-кучли-🔐");
    expect(await verifyPassword("паролʼ-жуда-кучли-🔐", hash)).toBe(true);
    expect(await verifyPassword("паролʼ-жуда-кучли", hash)).toBe(false);
  });
});

describe("verifyPassword", () => {
  it("refuses the wrong password", async () => {
    const hash = await hashPassword("hunter2");
    for (const wrong of ["hunter3", "hunter", "hunter2 ", " hunter2", "", "HUNTER2"]) {
      expect(await verifyPassword(wrong, hash), JSON.stringify(wrong)).toBe(false);
    }
  });

  it("refuses a hash with the key swapped out", async () => {
    const hash = await hashPassword("hunter2");
    const parts = hash.split("$");
    parts[5] = Buffer.from("not the right key at all").toString("base64url");
    expect(await verifyPassword("hunter2", parts.join("$"))).toBe(false);
  });

  it("refuses a hash with the salt swapped out", async () => {
    const hash = await hashPassword("hunter2");
    const parts = hash.split("$");
    parts[4] = Buffer.from("different salt..").toString("base64url");
    expect(await verifyPassword("hunter2", parts.join("$"))).toBe(false);
  });

  /**
   * A corrupt or foreign row must deny access, not crash the login route —
   * a throw here would turn one bad row into an outage for everyone.
   */
  it("returns false rather than throwing on a hash it cannot read", async () => {
    const nonsense = [
      "",
      "nonsense",
      "scrypt$",
      "scrypt$65536$8$1$onlyfiveparts",
      "scrypt$65536$8$1$$",
      "bcrypt$65536$8$1$c2FsdA$a2V5",
      "scrypt$notanumber$8$1$c2FsdA$a2V5",
      "scrypt$65536$8$1$c2FsdA",
      "$$$$$",
    ];
    for (const stored of nonsense) {
      expect(await verifyPassword("hunter2", stored), JSON.stringify(stored)).toBe(false);
    }
  });

  /**
   * Without a ceiling, a row claiming an enormous cost would hang the login
   * route for as long as whoever wrote it liked.
   */
  it("refuses an absurd cost rather than working through it", async () => {
    const slow = `scrypt$${2 ** 24}$8$1$c2FsdA$a2V5`;
    const started = Date.now();
    expect(await verifyPassword("hunter2", slow)).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("seedPassword", () => {
  it("throws when ADMIN_PASSWORD is unset, rather than failing open", async () => {
    delete process.env.ADMIN_PASSWORD;
    expect(() => seedPassword()).toThrow(/ADMIN_PASSWORD is not set/);
  });

  it("throws on an empty ADMIN_PASSWORD too", async () => {
    process.env.ADMIN_PASSWORD = "";
    expect(() => seedPassword()).toThrow(/ADMIN_PASSWORD is not set/);
  });

  it("returns it when it is set", async () => {
    process.env.ADMIN_PASSWORD = "a-real-password";
    expect(seedPassword()).toBe("a-real-password");
  });
});

describe("generatePassword", () => {
  it("gives a different password every time", () => {
    const seen = new Set(Array.from({ length: 50 }, () => generatePassword()));
    expect(seen.size).toBe(50);
  });

  it("gives something long enough to be worth generating", () => {
    for (let i = 0; i < 20; i++) {
      expect(generatePassword().length).toBeGreaterThanOrEqual(16);
    }
  });

  it("gives something safe to paste into a form or a URL", () => {
    for (let i = 0; i < 20; i++) {
      expect(generatePassword()).toMatch(/^[A-Za-z0-9_-]+$/);
    }
  });
});
