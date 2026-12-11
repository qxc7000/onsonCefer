import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSessionToken, readSessionToken } from "./session";

/**
 * The session cookie is the only thing standing between a stranger and a
 * teacher's queue, so the tests that matter are the ones about tokens that
 * should NOT be accepted.
 *
 * What the token deliberately does not prove is that the account is still
 * active — that lives in the database, and `requireStaff` checks it.
 */

const SECRET = "a-test-secret-that-is-certainly-long-enough";
const OTHER = "a-different-secret-also-long-enough-ok!!";

const original = process.env.ADMIN_SESSION_SECRET;
beforeEach(() => {
  process.env.ADMIN_SESSION_SECRET = SECRET;
});
afterEach(() => {
  if (original === undefined) delete process.env.ADMIN_SESSION_SECRET;
  else process.env.ADMIN_SESSION_SECRET = original;
});

const session = {
  userId: "user_123",
  role: "WRITING_TEACHER" as const,
  name: "Dilnoza Yusupova",
};

describe("a token this build issued", () => {
  it("reads back exactly what went in", async () => {
    const token = await createSessionToken(session);
    expect(await readSessionToken(token)).toEqual(session);
  });

  it("carries each role faithfully", async () => {
    for (const role of ["SUPERADMIN", "WRITING_TEACHER", "SPEAKING_TEACHER"] as const) {
      const token = await createSessionToken({ ...session, role });
      expect((await readSessionToken(token))?.role, role).toBe(role);
    }
  });
});

describe("a token that should not be accepted", () => {
  it("is null when there is no cookie at all", async () => {
    expect(await readSessionToken(undefined)).toBeNull();
    expect(await readSessionToken("")).toBeNull();
  });

  it("is null for something that is not a token", async () => {
    for (const junk of ["nonsense", "a.b.c", "....", "null"]) {
      expect(await readSessionToken(junk), junk).toBeNull();
    }
  });

  it("is null when the payload has been edited", async () => {
    const token = await createSessionToken(session);
    const [header, , signature] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ sub: "user_123", role: "SUPERADMIN" }),
    ).toString("base64url");
    expect(await readSessionToken([header, forged, signature].join("."))).toBeNull();
  });

  it("is null when it was signed with another secret", async () => {
    // Someone who guesses the cookie's shape still cannot mint one.
    const token = await new SignJWT({ role: "SUPERADMIN", name: "x" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user_123")
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(OTHER));
    expect(await readSessionToken(token)).toBeNull();
  });

  it("is null once it has expired", async () => {
    const token = await new SignJWT({ role: "SUPERADMIN", name: "x" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user_123")
      .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
      .sign(new TextEncoder().encode(SECRET));
    expect(await readSessionToken(token)).toBeNull();
  });

  it("is null for a role this build does not have", async () => {
    // Including "admin", which is what the old shared-password cookie said.
    for (const role of ["admin", "ADMIN", "TEACHER", "", null, 7]) {
      const token = await new SignJWT({ role, name: "x" })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject("user_123")
        .setIssuedAt()
        .setExpirationTime("1h")
        .sign(new TextEncoder().encode(SECRET));
      expect(await readSessionToken(token), JSON.stringify(role)).toBeNull();
    }
  });

  it("is null when it names no user", async () => {
    for (const sub of [undefined, ""]) {
      const builder = new SignJWT({ role: "SUPERADMIN", name: "x" })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("1h");
      const token = await (sub === undefined ? builder : builder.setSubject(sub)).sign(
        new TextEncoder().encode(SECRET),
      );
      expect(await readSessionToken(token), JSON.stringify(sub)).toBeNull();
    }
  });

  it("is null for an unsigned token claiming alg none", async () => {
    const header = Buffer.from(JSON.stringify({ alg: "none" })).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({ sub: "user_123", role: "SUPERADMIN" }),
    ).toString("base64url");
    expect(await readSessionToken(`${header}.${payload}.`)).toBeNull();
  });
});

describe("the secret itself", () => {
  it("refuses to sign with a missing or short secret", async () => {
    for (const value of [undefined, "", "too-short"]) {
      if (value === undefined) delete process.env.ADMIN_SESSION_SECRET;
      else process.env.ADMIN_SESSION_SECRET = value;
      await expect(createSessionToken(session)).rejects.toThrow(
        /ADMIN_SESSION_SECRET/,
      );
    }
  });

  it("refuses to read with a missing secret rather than accepting anything", async () => {
    const token = await createSessionToken(session);
    delete process.env.ADMIN_SESSION_SECRET;
    // A thrown secret() inside the try is caught and becomes "not signed in",
    // which is the safe direction.
    expect(await readSessionToken(token)).toBeNull();
  });
});
