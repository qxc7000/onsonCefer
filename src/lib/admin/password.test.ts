import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { passwordMatches } from "./password";

/**
 * The only thing keeping the admin panel shut. Note the deliberate contrast
 * with `tokenOk` in ../import/auth.ts: an unset IMPORT_TOKEN *denies* every
 * request, because a machine endpoint failing open would be silent. An unset
 * ADMIN_PASSWORD *throws*, because a person is standing at a login form and
 * should be told the server is misconfigured rather than handed a wrong
 * password message forever.
 */
const PASSWORD = "correct horse battery staple";

let saved: string | undefined;

beforeEach(() => {
  saved = process.env.ADMIN_PASSWORD;
});

afterEach(() => {
  if (saved === undefined) delete process.env.ADMIN_PASSWORD;
  else process.env.ADMIN_PASSWORD = saved;
});

describe("passwordMatches", () => {
  it("accepts the password", () => {
    process.env.ADMIN_PASSWORD = PASSWORD;
    expect(passwordMatches(PASSWORD)).toBe(true);
  });

  it("rejects a wrong password of the same length", () => {
    process.env.ADMIN_PASSWORD = PASSWORD;
    expect(passwordMatches("x".repeat(PASSWORD.length))).toBe(false);
  });

  it("rejects a prefix, a suffix and an empty attempt", () => {
    process.env.ADMIN_PASSWORD = PASSWORD;
    expect(passwordMatches(PASSWORD.slice(0, -1))).toBe(false);
    expect(passwordMatches(`${PASSWORD}x`)).toBe(false);
    expect(passwordMatches("")).toBe(false);
  });

  it("is case and whitespace sensitive", () => {
    process.env.ADMIN_PASSWORD = PASSWORD;
    expect(passwordMatches(PASSWORD.toUpperCase())).toBe(false);
    expect(passwordMatches(` ${PASSWORD}`)).toBe(false);
    expect(passwordMatches(`${PASSWORD} `)).toBe(false);
  });

  it("never throws on a wrong-length attempt", () => {
    process.env.ADMIN_PASSWORD = PASSWORD;
    for (const given of ["", "a", "a".repeat(10_000)]) {
      expect(() => passwordMatches(given)).not.toThrow();
      expect(passwordMatches(given)).toBe(false);
    }
  });

  it("compares bytes, so a multi-byte password still works", () => {
    const password = "пароль-парол";
    process.env.ADMIN_PASSWORD = password;
    expect(passwordMatches(password)).toBe(true);
    expect(passwordMatches("пароль-парох")).toBe(false);
  });

  // Loud rather than silent: an unset password must not become "no password
  // matches", which would look like a forgotten password forever.
  it("throws when ADMIN_PASSWORD is unset", () => {
    delete process.env.ADMIN_PASSWORD;
    expect(() => passwordMatches("anything")).toThrow(/ADMIN_PASSWORD is not set/);
  });

  it("throws when ADMIN_PASSWORD is empty, rather than accepting an empty attempt", () => {
    process.env.ADMIN_PASSWORD = "";
    expect(() => passwordMatches("")).toThrow(/ADMIN_PASSWORD is not set/);
  });
});
