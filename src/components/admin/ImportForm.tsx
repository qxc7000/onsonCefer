"use client";

import { useState, useTransition } from "react";
import {
  type CheckResult,
  checkPastedPaper,
  savePastedPaper,
} from "@/lib/admin/actions";
import { Card, CardActions, danger, input, primary, secondary } from "./ui";

const EXAMPLE = `TITLE Reading Paper 2
SLUG reading-paper-2
SUMMARY Honeybees · a village noticeboard · the Arctic tern
MINUTES 60

=== PART 1
INSTRUCTION Read the text. Fill in each gap with ONE word. You must use a word which is somewhere in the rest of the text.
TITLE THE COLOUR BENEATH THE GREEN

For most of the year a maple leaf is green, and the reason is a pigment called chlorophyll. There is so much of this green {1} in a healthy leaf that it hides every other colour.

QUESTIONS
1 GAP
= pigment

=== PART 3
INSTRUCTION Choose the correct heading for each paragraph.
TITLE BORROWING THE DRILL
OPTIONS-TITLE List of headings:
OPTIONS
A A shelf for everything
B Where the idea began
C A quieter way to shop

I | What the shelves hold instead is objects. Drills, sewing machines, tents.

II | Places like it are not quite as new as they look.

QUESTIONS
15 MATCH Paragraph I
= A

16 MATCH Paragraph II
= B

=== PART 4
INSTRUCTION Read the following text for questions 21-25.
TITLE THE MACHINE THAT CHANGED THE STREET

The first attempt arrived in 1817. What it did not have was pedals.

QUESTIONS
GROUP For questions 21-24, choose the correct answer A, B, C, or D.

21 CHOICE The Laufmaschine differed from later bicycles in that it …
- had wheels of unequal size.
- was steered using the rear wheel.
* had no pedals.
- was built entirely of metal.

GROUP For questions 25-29, decide if the statements agree with the text.

25 TF The first machine had pedals.
= FALSE
`;

export function ImportForm({ initialText = "" }: { initialText?: string }) {
  const [text, setText] = useState(initialText);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const errors = result
    ? [
        ...result.parse.map((p) => `Line ${p.line}: ${p.message}`),
        ...result.content
          .filter((p) => p.level === "error")
          .map((p) => `${p.where}: ${p.message}`),
      ]
    : [];
  const warnings =
    result?.content.filter((p) => p.level === "warning").map((p) => `${p.where}: ${p.message}`) ?? [];

  function check() {
    setSaveError(null);
    start(async () => setResult(await checkPastedPaper(text)));
  }

  function save() {
    setSaveError(null);
    start(async () => {
      const outcome = await savePastedPaper(text);
      // A success redirects, so anything returned here is a refusal.
      if (outcome && "error" in outcome) setSaveError(outcome.error);
    });
  }

  return (
    <div className="mt-8">
      <Card>
        <div className="p-5">
          <label className="block">
            <span className="text-[12px] font-semibold tracking-[0.04em] text-muted uppercase">
              Paste the whole paper
            </span>
            <textarea
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setResult(null);
              }}
              rows={22}
              spellCheck={false}
              placeholder="Paste here, or load the example below to see the format."
              className={`${input} resize-y font-mono text-[12.5px] leading-6`}
            />
          </label>
        </div>
        <CardActions>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setText(EXAMPLE);
                setResult(null);
              }}
              className={secondary}
            >
              Load example
            </button>
            {text !== "" && (
              <button
                type="button"
                onClick={() => {
                  setText("");
                  setResult(null);
                }}
                className={danger}
              >
                Clear
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={check}
            disabled={pending || text.trim() === ""}
            className={`${primary} disabled:opacity-40`}
          >
            {pending ? "Checking…" : "Check"}
          </button>
        </CardActions>
      </Card>

      {result && (
        <div className="mt-6 space-y-4">
          {result.paper && (
            <Card>
              <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line p-4">
                <span className="text-[16px] font-semibold">
                  {result.paper.title || "Untitled"}
                </span>
                <span className="font-mono text-[12.5px] text-muted">
                  /{result.paper.slug} · {result.paper.questions} questions ·{" "}
                  {result.paper.minutes} min
                </span>
              </div>
              <ul className="divide-y divide-line">
                {result.parts.map((part) => (
                  <li
                    key={part.number}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-[13.5px]"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-tint text-[11.5px] font-semibold">
                      {part.number}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {part.title || (
                        <span className="text-muted italic">no title</span>
                      )}
                    </span>
                    <span className="text-muted">
                      {part.range} · {part.questions} q ·{" "}
                      {part.paragraphs} para
                      {part.options > 0 && ` · ${part.options} options`}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {errors.length > 0 ? (
            <Card className="border-red-200 bg-red-50">
              <div className="p-4">
                <p className="text-[13.5px] font-semibold text-red-900">
                  {errors.length} {errors.length === 1 ? "problem" : "problems"} to fix
                </p>
                <ul className="mt-2 space-y-1">
                  {errors.map((message, index) => (
                    <li key={index} className="text-[13px] leading-6 text-red-900">
                      {message}
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          ) : (
            <Card className="border-green-200 bg-green-50">
              <p className="p-4 text-[13.5px] leading-6 text-green-900">
                Reads cleanly and passes every content rule. It will be saved as
                a draft — publish it from the paper page when you are ready.
              </p>
            </Card>
          )}

          {warnings.length > 0 && (
            <Card tone="quiet">
              <div className="p-4">
                <p className="text-[12px] font-semibold tracking-[0.04em] text-muted uppercase">
                  Worth a look
                </p>
                <ul className="mt-2 space-y-1">
                  {warnings.map((message, index) => (
                    <li key={index} className="text-[13px] leading-6 text-muted">
                      {message}
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          )}

          {saveError && (
            <p className="text-[13.5px] font-medium text-red-700">{saveError}</p>
          )}

          <button
            type="button"
            onClick={save}
            disabled={pending || !result.ok}
            className={`${primary} disabled:cursor-not-allowed disabled:opacity-40`}
          >
            {pending ? "Saving…" : "Save as draft"}
          </button>
        </div>
      )}
    </div>
  );
}
