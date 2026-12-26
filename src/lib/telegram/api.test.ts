import { describe, expect, it } from "vitest";
import { markupFor, type Buttons, type Menu } from "./api";

/**
 * One keyboard per message, and which one wins.
 *
 * Telegram allows exactly one `reply_markup`, and the bot's booking flow
 * asks for two at once: the step's inline buttons, and the standing menu
 * under the message box. The menu used to win, which dropped the buttons
 * — so the booking summary arrived with nothing to press and nobody could
 * finish a booking in the bot at all.
 */

const BUTTONS: Buttons = [
  { text: "✅ Correct, go to payment", data: "b:confirm" },
  { text: "✖️ Cancel", data: "b:cancel" },
];
const MENU: Menu = [["📝 Book a test", "📋 My tests"], ["🌐 Website"]];

describe("markupFor", () => {
  it("keeps the step's buttons when a menu is asked for too", () => {
    const markup = markupFor({ buttons: BUTTONS, menu: MENU });
    expect(markup).toHaveProperty("inline_keyboard");
    expect(markup).not.toHaveProperty("keyboard");
    const inline = (markup as { inline_keyboard: { text: string; callback_data?: string }[][] }).inline_keyboard;
    expect(inline[0].map((b) => b.callback_data)).toEqual(["b:confirm", "b:cancel"]);
  });

  it("sends the menu when the message has no buttons of its own", () => {
    const markup = markupFor({ menu: MENU });
    expect(markup).toHaveProperty("keyboard");
    expect(markup).toMatchObject({ is_persistent: true, resize_keyboard: true });
  });

  it("lets a contact request beat everything: it is the whole step", () => {
    const markup = markupFor({ buttons: BUTTONS, menu: MENU, requestContact: "📱 Share phone" });
    expect(markup).toMatchObject({
      keyboard: [[{ text: "📱 Share phone", request_contact: true }]],
      one_time_keyboard: true,
    });
  });

  it("carries nothing when nothing was asked for", () => {
    expect(markupFor({})).toBeUndefined();
    expect(markupFor({ buttons: [] })).toBeUndefined();
    expect(markupFor({ buttons: [], menu: MENU })).toHaveProperty("keyboard");
  });

  it("passes a url button through as a url, not a callback", () => {
    const markup = markupFor({ buttons: [{ text: "Open the test", url: "https://example.test/t" }] });
    const inline = (markup as { inline_keyboard: { text: string; url?: string }[][] }).inline_keyboard;
    expect(inline[0][0]).toEqual({ text: "Open the test", url: "https://example.test/t" });
  });
});
