import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { tokenOk, unauthorized } from "./auth";

/**
 * This is the only thing standing between the machine endpoints and the
 * open internet, so the cases that matter are the ones where it must say no:
 * an unset secret, a short secret, and a near-miss.
 */
const SECRET = "a".repeat(32);

let saved: string | undefined;

beforeEach(() => {
  saved = process.env.IMPORT_TOKEN;
});

afterEach(() => {
  if (saved === undefined) delete process.env.IMPORT_TOKEN;
  else process.env.IMPORT_TOKEN = saved;
});

function requestWith(authorization?: string): Request {
  return new Request("https://example.test/api/import", {
    method: "POST",
    headers: authorization ? { authorization } : {},
  });
}

describe("tokenOk", () => {
  it("accepts the right secret as a bearer token", () => {
    process.env.IMPORT_TOKEN = SECRET;
    expect(tokenOk(requestWith(`Bearer ${SECRET}`))).toBe(true);
  });

  // An unset token must deny everything, never allow everything. This is the
  // single most important line in the file.
  it("denies everything when IMPORT_TOKEN is unset", () => {
    delete process.env.IMPORT_TOKEN;
    expect(tokenOk(requestWith(`Bearer ${SECRET}`))).toBe(false);
    expect(tokenOk(requestWith("Bearer "))).toBe(false);
    expect(tokenOk(requestWith())).toBe(false);
  });

  it("denies everything when IMPORT_TOKEN is empty", () => {
    process.env.IMPORT_TOKEN = "";
    expect(tokenOk(requestWith("Bearer "))).toBe(false);
    expect(tokenOk(requestWith())).toBe(false);
  });

  // A short secret is treated as no secret, so a placeholder left in .env
  // cannot accidentally become the password.
  it("refuses to use a secret shorter than 24 characters", () => {
    for (const weak of ["x", "changeme", "a".repeat(23)]) {
      process.env.IMPORT_TOKEN = weak;
      expect(tokenOk(requestWith(`Bearer ${weak}`))).toBe(false);
    }
  });

  it("accepts a secret of exactly 24 characters", () => {
    const token = "b".repeat(24);
    process.env.IMPORT_TOKEN = token;
    expect(tokenOk(requestWith(`Bearer ${token}`))).toBe(true);
  });

  it("rejects a wrong secret of the same length", () => {
    process.env.IMPORT_TOKEN = SECRET;
    expect(tokenOk(requestWith(`Bearer ${"b".repeat(32)}`))).toBe(false);
  });

  it("rejects a near miss in the last character", () => {
    process.env.IMPORT_TOKEN = SECRET;
    const nearly = `${"a".repeat(31)}b`;
    expect(tokenOk(requestWith(`Bearer ${nearly}`))).toBe(false);
  });

  it("rejects a prefix and a secret with anything appended", () => {
    process.env.IMPORT_TOKEN = SECRET;
    expect(tokenOk(requestWith(`Bearer ${SECRET.slice(0, 31)}`))).toBe(false);
    expect(tokenOk(requestWith(`Bearer ${SECRET}x`))).toBe(false);
  });

  it("requires the Bearer scheme, spelled that way", () => {
    process.env.IMPORT_TOKEN = SECRET;
    expect(tokenOk(requestWith(SECRET))).toBe(false);
    expect(tokenOk(requestWith(`bearer ${SECRET}`))).toBe(false);
    expect(tokenOk(requestWith(`Token ${SECRET}`))).toBe(false);
    expect(tokenOk(requestWith(`Basic ${SECRET}`))).toBe(false);
  });

  it("rejects a second space after the scheme", () => {
    process.env.IMPORT_TOKEN = SECRET;
    expect(tokenOk(requestWith(`Bearer  ${SECRET}`))).toBe(false);
  });

  /**
   * Surrounding whitespace never reaches here: HTTP strips it from a header
   * value, and `Request` does the same, so "Bearer <secret> " arrives as
   * "Bearer <secret>" and is correctly accepted. Internal whitespace is
   * preserved and is rejected by the length check above.
   */
  it("sees a header the platform has already trimmed", () => {
    process.env.IMPORT_TOKEN = SECRET;
    expect(
      requestWith(`Bearer ${SECRET} `).headers.get("authorization"),
    ).toBe(`Bearer ${SECRET}`);
    expect(tokenOk(requestWith(`Bearer ${SECRET} `))).toBe(true);
  });

  it("rejects a missing header without throwing", () => {
    process.env.IMPORT_TOKEN = SECRET;
    expect(tokenOk(requestWith())).toBe(false);
  });

  // The length check runs before the constant-time compare, which is what
  // stops timingSafeEqual throwing on mismatched buffer lengths.
  it("never throws on a wrong-length token", () => {
    process.env.IMPORT_TOKEN = SECRET;
    for (const given of ["", "x", "a".repeat(1000)]) {
      expect(() => tokenOk(requestWith(`Bearer ${given}`))).not.toThrow();
      expect(tokenOk(requestWith(`Bearer ${given}`))).toBe(false);
    }
  });

  it("compares bytes, not characters, for a multi-byte secret", () => {
    const token = `${"é".repeat(12)}aaaaaaaaaaaa`;
    process.env.IMPORT_TOKEN = token;
    expect(() => tokenOk(requestWith(`Bearer ${token}`))).not.toThrow();
  });
});

describe("unauthorized", () => {
  it("is a 401 that says how to authenticate", async () => {
    const response = unauthorized();
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.error).toMatch(/Authorization: Bearer/);
  });

  it("does not leak the secret", async () => {
    process.env.IMPORT_TOKEN = SECRET;
    const body = await unauthorized().json();
    expect(JSON.stringify(body)).not.toContain(SECRET);
  });
});
