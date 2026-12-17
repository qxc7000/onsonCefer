import { describe, expect, it } from "vitest";
import { readScript } from "./draft-audio";

/**
 * Reading a script into turns. The audio itself needs a Mac and is not
 * tested here; who says what is the part that can be got wrong quietly.
 */
describe("reading a Listening script", () => {
  it("splits speakers from what they say", () => {
    expect(readScript("MAN: Good morning.\nWOMAN: Hello.")).toEqual([
      { speaker: "MAN", text: "Good morning." },
      { speaker: "WOMAN", text: "Hello." },
    ]);
  });

  it("keeps a wrapped speech with the speaker who started it", () => {
    // A long turn wraps in the editor; it must not become a second voice.
    expect(readScript("MAN: I went to the shop\nand bought some bread.")).toEqual([
      { speaker: "MAN", text: "I went to the shop and bought some bread." },
    ]);
  });

  it("gives an unlabelled opening line to the narrator", () => {
    expect(readScript("You will hear a conversation.")).toEqual([
      { speaker: "NARRATOR", text: "You will hear a conversation." },
    ]);
  });

  it("reads a pause as a pause rather than as words", () => {
    const turns = readScript("MAN: Ready?\n[pause 5]\nWOMAN: Yes.");
    expect(turns[1]).toEqual({ speaker: "__PAUSE__", text: "5" });
    expect(turns).toHaveLength(3);
  });

  it("defaults a bare pause to two seconds", () => {
    expect(readScript("[pause]")[0]).toEqual({ speaker: "__PAUSE__", text: "2" });
  });

  it("ignores blank lines", () => {
    expect(readScript("MAN: One.\n\n\nWOMAN: Two.")).toHaveLength(2);
  });

  it("does not mistake a sentence with a colon for a speaker", () => {
    // Only an all-caps label before the colon names a speaker.
    const turns = readScript("MAN: She said: come in.");
    expect(turns).toEqual([{ speaker: "MAN", text: "She said: come in." }]);
  });
});
