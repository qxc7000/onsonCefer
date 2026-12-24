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

function englishIn(source: string): string[] {
  const code = withoutComments(source);
  const found: string[] = [];

  // A sentence written between the tags, on its own line or inline.
  for (const m of code.matchAll(/>\s*([^<>{}\n][^<>{}]*?)\s*</g)) {
    if (looksLikeProse(m[1])) found.push(`markup: "${m[1].trim()}"`);
  }

  // A sentence given to a prop that is shown or read out.
  for (const prop of PROPS) {
    for (const m of code.matchAll(new RegExp(`(?<![\\w-])${prop}=\\{?"([^"]+)"`, "g"))) {
      if (looksLikeProse(m[1])) found.push(`${prop}: "${m[1]}"`);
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

  it("leaves class names, ids and the section names alone", () => {
    expect(englishIn(`<div className="grid size-12 shrink-0 place-items-center rounded-full" />`)).toEqual([]);
    expect(englishIn(`<ExamBar section="Listening" />`)).toEqual([]);
    expect(englishIn(`const types = ["audio/webm;codecs=opus", "audio/mp4"];`)).toEqual([]);
    expect(englishIn(`<p>{t.runner.audioPressPlay}</p>`)).toEqual([]);
  });
});
