import { describe, expect, it } from "vitest";
import { studentName } from "./student-name";

/**
 * One name for a student across the panel (A4).
 *
 * Bookings showed the name they typed when booking; Sittings showed the
 * Telegram one — and then asked the owner to check that the name on the
 * paper matched, using the name the student had never written down.
 */

describe("studentName", () => {
  it("shows the name they booked under, with Telegram underneath", () => {
    expect(
      studentName({ fullName: "Kamolxoʻja Rahimov", firstName: "Kamolxoʻja", username: "Kamolxoja_06" }),
    ).toEqual({ name: "Kamolxoʻja Rahimov", second: "Kamolxoʻja · @Kamolxoja_06" });
  });

  it("does not repeat itself when the two are the same", () => {
    expect(studentName({ fullName: "Aziz Karimov", firstName: "Aziz", lastName: "Karimov", username: "aziz" })).toEqual({
      name: "Aziz Karimov",
      second: "@aziz",
    });
  });

  it("falls back to Telegram for somebody who has never booked", () => {
    expect(studentName({ firstName: "Madina", lastName: "Rashidova", username: "madina_r" })).toEqual({
      name: "Madina Rashidova",
      second: "@madina_r",
    });
  });

  it("uses the handle when that is all there is", () => {
    expect(studentName({ username: "ghost" })).toEqual({ name: "@ghost", second: null });
  });

  it("never prints an empty name", () => {
    expect(studentName({})).toEqual({ name: "—", second: null });
    expect(studentName({ fullName: "   " })).toEqual({ name: "—", second: null });
  });
});
