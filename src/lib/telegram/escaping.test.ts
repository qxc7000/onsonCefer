import { describe, expect, it } from "vitest";
import { escapeHtml } from "./api";
import { BOT, type BotLang } from "@/bot/messages";

/**
 * Nothing a person typed reaches Telegram as HTML.
 *
 * Every bot message is sent with `parse_mode: "HTML"`. A student called
 * "Ali <3" or an owner who types "the photo doesn't show <amount>" used
 * to make Telegram refuse the whole message — and because the send is
 * deliberately quiet, nobody heard: no 🔔 for the owner, no ❌ for the
 * student, and the student was still told "Sent".
 */

const NASTY = 'Ali <3 & "Bob" > Co';
const ESCAPED = escapeHtml(NASTY);

/** The tags the bot is allowed to send. Everything else must be escaped. */
const ALLOWED = /<\/?(b|i|u|s|code|pre|a href="[^"]*")>/g;

function strayAngleBrackets(html: string): string[] {
  const bare = html.replace(ALLOWED, "");
  return [...bare].filter((c) => c === "<" || c === ">");
}

describe("escapeHtml", () => {
  it("turns the three characters that break a message", () => {
    expect(escapeHtml("<")).toBe("&lt;");
    expect(escapeHtml(">")).toBe("&gt;");
    expect(escapeHtml("&")).toBe("&amp;");
  });

  it("escapes the ampersand first, so nothing is escaped twice", () => {
    expect(escapeHtml("&lt;")).toBe("&amp;lt;");
  });

  it("leaves an ordinary name alone", () => {
    expect(escapeHtml("Kamolxoʻja Rahimov")).toBe("Kamolxoʻja Rahimov");
  });
});

describe("every message that carries something a person typed", () => {
  const langs: BotLang[] = ["uz", "en"];

  for (const lang of langs) {
    const m = BOT[lang];

    it(`is still valid HTML with an awkward name (${lang})`, () => {
      const messages = [
        m.welcome(ESCAPED),
        m.rejected(ESCAPED),
        m.confirmedOnline(ESCAPED),
        m.confirmedCentre({ test: ESCAPED, when: "29-dekabr, 10:00", address: ESCAPED }),
        m.reminder({ time: "10:00", address: ESCAPED }),
        m.retryGiven(ESCAPED),
        m.openBookingExists(ESCAPED, "ABC123"),
        m.summary({
          test: ESCAPED,
          place: m.centre,
          time: "29-dekabr, 10:00",
          name: ESCAPED,
          phone: "+998 90 123 45 67",
          price: "80 000",
        }),
        m.pay({ price: "80 000", card: "1111 2222 3333 4444", holder: ESCAPED, code: "ABC123" }),
      ];
      for (const text of messages) {
        expect(strayAngleBrackets(text)).toEqual([]);
        expect(text).toContain("&lt;3");
      }
    });

    it(`keeps the awkward characters readable rather than dropping them (${lang})`, () => {
      expect(m.rejected(ESCAPED)).toContain("&amp;");
      expect(m.rejected(ESCAPED)).toContain("&gt;");
    });
  }
});
