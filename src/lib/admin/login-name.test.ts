import { describe, expect, it } from "vitest";
import { loginProblem, normaliseLogin } from "./login-name";

/**
 * The pure half of account handling. It lives in its own module precisely so
 * these tests need no database — the rest of users.ts does.
 */

describe("normaliseLogin", () => {
  it("lowercases, so one teacher is not two accounts", () => {
    expect(normaliseLogin("Dilnoza")).toBe("dilnoza");
    expect(normaliseLogin("DILNOZA")).toBe("dilnoza");
  });

  it("trims, so a pasted login with a stray space still signs in", () => {
    expect(normaliseLogin("  dilnoza  ")).toBe("dilnoza");
    expect(normaliseLogin("\tdilnoza\n")).toBe("dilnoza");
  });
});

describe("loginProblem", () => {
  it("accepts an ordinary login", () => {
    for (const login of ["dilnoza", "bekzod.rahimov", "teacher_1", "a-b-c", "admin"]) {
      expect(loginProblem(login), login).toBeNull();
    }
  });

  it("accepts a login that only needs normalising", () => {
    expect(loginProblem("  Dilnoza  ")).toBeNull();
  });

  it("insists on one at all", () => {
    expect(loginProblem("")).toMatch(/needed/i);
    expect(loginProblem("   ")).toMatch(/needed/i);
  });

  it("refuses one too short to be meant", () => {
    expect(loginProblem("ab")).toMatch(/three characters/);
  });

  it("refuses one too long for the column", () => {
    expect(loginProblem("x".repeat(33))).toMatch(/thirty-two/);
    expect(loginProblem("x".repeat(32))).toBeNull();
  });

  it("refuses characters that would make two logins look alike", () => {
    // A space or a lookalike glyph is how one account quietly becomes two.
    for (const login of [
      "dil noza",
      "dilnoza!",
      "dil/noza",
      "dil\\noza",
      "дилноза",
      "dilnoza@centre",
      "<script>",
    ]) {
      expect(loginProblem(login), login).toMatch(/letters, numbers/);
    }
  });
});
