import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The exam screens must not carry their own English.
 *
 * CLAUDE.md: every student-facing string lives in `dict.ts`, in both
 * languages. The exam runner broke that rule twice — once for the cover
 * and the navigation, then again for the recording panel, the headphone
 * test, the microphone check and the Writing upload — and both times it
 * was only found by sitting a mock in Uzbek and reading the screen.
 *
 * So the rule is checked here instead. This reads the components a
 * candidate sees and looks for the two shapes the bug always took: a
 * sentence written straight into the markup, and a sentence handed to a
 * prop or an error. Anything it finds belongs in `dict.ts`.
 *
 * It is deliberately narrow. Class names, ids, media types and the exam's
 * own section names are not prose and are left alone.
 */

const FILES = [
  "src/components/PaperRunner.tsx",
  "src/components/exam/AudioPart.tsx",
  "src/components/exam/BeforeYouStart.tsx",
  "src/components/exam/HandInWarning.tsx",
  "src/components/exam/shell.tsx",
  "src/components/exam/SpeakerTest.tsx",
  "src/components/centre/SpeakingCentre.tsx",
  "src/components/centre/WritingOnPaper.tsx",
  "src/components/online/OnlineRunner.tsx",
  "src/components/online/WritingAtHome.tsx",
];

/** Props whose value is read out or shown as it is written. */
const PROPS = ["aria-label", "alt", "placeholder", "title", "detail", "note", "sub", "label", "lockedReason", "clockLabel"];

/** Calls that put a sentence on the screen. */
const CALLS = ["setError", "setMicError", "setSaveError"];

/** The section names are the same word in both languages, as in dict.ts. */
const ALLOWED = new Set(["Listening", "Reading", "Writing", "Speaking", "use client", "use strict"]);

/** Two or more words, starting like a sentence. Not a class list or an id. */
function looksLikeProse(text: string): boolean {
  const s = text.trim();
  if (ALLOWED.has(s)) return false;
  if (!/^[A-Z]/.test(s)) return false;
  if (!/^[A-Za-z0-9 ,.'’!?—–:;()&%-]+$/.test(s)) return false;
  return s.split(/\s+/).filter((w) => /[A-Za-z]{2,}/.test(w)).length >= 2;
}

function withoutComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
}

/**
 * `{…}` holes stand for whatever they print, so what is left is the
 * English written around them: `You have {n} minutes to check` hid from an
 * earlier version of this test for exactly that reason.
 */
function withoutHoles(code: string): string {
  return code.replace(/\{[^{}]*\}/g, " \u0001 ");
}

function englishIn(source: string): string[] {
  const code = withoutComments(source);
  const found: string[] = [];

  // A sentence written between the tags, around any holes.
  for (const m of withoutHoles(code).matchAll(/>([^<>]+)</g)) {
    for (const piece of m[1].split("\u0001")) {
      if (looksLikeProse(piece)) found.push(`markup: "${piece.trim()}"`);
    }
  }

  // A sentence given to a prop that is shown or read out, quoted or in a
  // template.
  for (const prop of PROPS) {
    const quoted = new RegExp(`(?<![\\w-])${prop}=\\{?"([^"]+)"`, "g");
    const template = new RegExp(`(?<![\\w-])${prop}=\\{\`([^\`]+)\``, "g");
    for (const m of code.matchAll(quoted)) {
      if (looksLikeProse(m[1])) found.push(`${prop}: "${m[1]}"`);
    }
    for (const m of code.matchAll(template)) {
      for (const piece of withoutHoles(m[1].replace(/\$\{/g, "{")).split("\u0001")) {
        if (looksLikeProse(piece)) found.push(`${prop}: "${piece.trim()}"`);
      }
    }
  }

  // A sentence handed to an error.
  for (const call of CALLS) {
    for (const m of code.matchAll(new RegExp(`${call}\\(\\s*"([^"]+)"`, "g"))) {
      if (looksLikeProse(m[1])) found.push(`${call}: "${m[1]}"`);
    }
  }

  return found;
}

describe("the exam screens", () => {
  for (const file of FILES) {
    it(`says nothing in English of its own: ${file}`, () => {
      const source = readFileSync(join(process.cwd(), file), "utf8");
      expect(englishIn(source)).toEqual([]);
    });
  }

  it("notices a sentence that went straight into the markup", () => {
    expect(englishIn(`<p>Press play when you are ready.</p>`)).toEqual([
      'markup: "Press play when you are ready."',
    ]);
    expect(englishIn(`<button aria-label="Play the recording" />`)).toEqual([
      'aria-label: "Play the recording"',
    ]);
    expect(englishIn(`setError("The recording did not load.")`)).toEqual([
      'setError: "The recording did not load."',
    ]);
  });

  it("sees through the {holes} that hid a sentence before", () => {
    // Only the fragment that starts like a sentence is reported. One is
    // enough to fail the file and send the whole line to dict.ts.
    expect(englishIn("<div>{t.runner.recordingsOver} You have {n} minutes to check.</div>")).toEqual([
      'markup: "You have"',
    ]);
    expect(englishIn("<HandingIn title={`Handing in ${name}…`} />")).toEqual(['title: "Handing in"']);
  });

  it("leaves class names, ids and the section names alone", () => {
    expect(englishIn(`<div className="grid size-12 shrink-0 place-items-center rounded-full" />`)).toEqual([]);
    expect(englishIn(`<ExamBar section="Listening" />`)).toEqual([]);
    expect(englishIn(`const types = ["audio/webm;codecs=opus", "audio/mp4"];`)).toEqual([]);
    expect(englishIn(`<p>{t.runner.audioPressPlay}</p>`)).toEqual([]);
  });
});
