"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Editable } from "@/components/admin/Editable";
import { shapeOf, specFor, type ExamId } from "@/lib/exam/spec";
import {
  addOption,
  addParagraph,
  addQuestion,
  deleteOption,
  deleteParagraph,
  deleteQuestion,
  saveOptions,
  saveParagraphs,
  patchQuestion,
  updatePart,
} from "@/lib/admin/actions";

/* -------------------------------------------------------------- shapes -- */

type Q = {
  id: string;
  number: number;
  kind: string;
  prompt: string | null;
  choices: string[];
  answerIndex: number | null;
  answerTf: string | null;
  label: string | null;
  answerLetter: string | null;
  sentence: string | null;
  accepted: string[];
  maxWords: number | null;
};

type Part = {
  id: string;
  number: number;
  title: string;
  instruction: string;
  intro: string | null;
  optionsTitle: string | null;
  layout: string;
  paragraphs: { id: string; label: string | null; text: string }[];
  options: { id: string; letter: string; text: string }[];
  groups: { id: string; instruction: string; questions: Q[] }[];
};

const KINDS = [
  { id: "CHOICE", label: "Multiple choice" },
  { id: "TRUE_FALSE", label: "True / False / Not Given" },
  { id: "MATCH", label: "Matching" },
  { id: "GAP", label: "Gap fill" },
] as const;

/* ------------------------------------------------------------- builder -- */

/**
 * Reading, edited on the page the candidate will sit.
 *
 * The layout deliberately mirrors `PaperRunner` — passage left, questions
 * right, parts across the top — so what you are typing into is the thing
 * being made, not a form that describes it. Every edit saves on blur; there
 * is no Save button to forget.
 */
export function ReadingBuilder({
  paperId,
  title,
  exam,
  parts,
}: {
  paperId: string;
  title: string;
  exam: ExamId;
  parts: Part[];
}) {
  const router = useRouter();
  const [saving, startSaving] = useTransition();
  const [index, setIndex] = useState(0);
  const part = parts[Math.min(index, parts.length - 1)];

  /** Every write goes through here, so saving state is never half-tracked. */
  const run = (action: (data: FormData) => Promise<void>, fields: Record<string, string>) => {
    const data = new FormData();
    data.set("paperId", paperId);
    data.set("partId", part.id);
    for (const [key, value] of Object.entries(fields)) data.set(key, value);
    startSaving(async () => {
      await action(data);
      router.refresh();
    });
  };

  /** Only the field that changed, so a second edit cannot undo the first. */
  const savePart = (
    changed: Partial<Record<"title" | "instruction" | "intro" | "optionsTitle", string>>,
  ) => run(updatePart, { id: part.id, ...changed });

  const saveParagraph = (id: string, changed: { label?: string; text?: string }) => {
    const existing = part.paragraphs.find((p) => p.id === id);
    run(saveParagraphs, {
      paragraphId: id,
      [`label-${id}`]: changed.label ?? existing?.label ?? "",
      [`text-${id}`]: changed.text ?? existing?.text ?? "",
    });
  };

  const saveQuestion = (q: Q, changed: Record<string, string>) =>
    run(patchQuestion, { id: q.id, ...changed });

  const questions = part.groups.flatMap((g) => g.questions);
  const total = parts.reduce(
    (n, p) => n + p.groups.reduce((m, g) => m + g.questions.length, 0),
    0,
  );

  // What a finished paper needs, from the spec rather than a number typed
  // here. Without this the page never tells you how far from done you are.
  const target = shapeOf(specFor(exam), "reading").questions;
  const short = target - total;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)]">
      {/* ---------------------------------------------------------- bar -- */}
      <header className="sticky top-0 z-20 border-b border-line bg-panel/90 backdrop-blur-xl">
        <div className="flex h-12 items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href={`/admin/papers/${paperId}`}
              className="text-[13px] text-muted hover:text-foreground"
            >
              ←
            </Link>
            <span className="truncate text-[14.5px] font-semibold">{title}</span>
            <span
              className={`a-badge shrink-0 ${
                total === target ? "a-badge--good" : "a-badge--quiet"
              }`}
              title={
                short > 0
                  ? `${short} more to write`
                  : short < 0
                    ? `${-short} too many`
                    : "the full paper"
              }
            >
              <span className="a-num">{total}</span> / {target}
              {short > 0 && <span className="opacity-60"> · {short} to go</span>}
              {short < 0 && <span> · {-short} too many</span>}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`text-[12.5px] transition-opacity ${
                saving ? "text-muted opacity-100" : "opacity-0"
              }`}
            >
              Saving…
            </span>
            <Link
              href={`/admin/papers/${paperId}/preview`}
              className="a-btn a-btn--ghost a-btn--sm"
            >
              Preview
            </Link>
          </div>
        </div>

        <div className="h-[3px] w-full bg-[var(--well)]" aria-hidden>
          <div
            className={`h-full transition-[width] duration-500 ${
              total > target ? "bg-[var(--bad)]" : "bg-accent"
            }`}
            style={{ width: `${Math.min(100, (total / target) * 100)}%` }}
          />
        </div>

        <nav aria-label="Parts" className="flex gap-1.5 overflow-x-auto border-t border-line px-4 py-2">
          {parts.map((p, i) => {
            const count = p.groups.reduce((n, g) => n + g.questions.length, 0);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-current={i === index ? "true" : undefined}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                  i === index
                    ? "bg-accent text-accent-ink"
                    : "bg-[var(--well)] text-muted hover:text-foreground"
                }`}
              >
                <span className="font-semibold">Part {p.number}</span>
                {p.title.trim() !== "" && (
                  <span className="ml-1.5 hidden max-w-[12rem] truncate align-bottom text-[12px] font-normal opacity-70 sm:inline-block">
                    {p.title}
                  </span>
                )}
                <span
                  className={`a-num ml-2 ${i === index ? "opacity-75" : "opacity-50"}`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* ------------------------------------------------------- the page -- */}
      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-2 lg:gap-px lg:bg-line">
        {/* ---- passage ---- */}
        <section className="bg-panel p-6">
          <Editable
            as="h1"
            value={part.title}
            placeholder="PASSAGE TITLE"
            multiline={false}
            onSave={(title) => savePart({ title })}
            className="block text-center text-[16px] font-semibold tracking-wide"
          />

          <Editable
            as="p"
            value={part.intro ?? ""}
            placeholder="Lead-in above the text, if the paper has one"
            onSave={(intro) => savePart({ intro })}
            className="mt-4 block text-[14px] leading-7 italic"
          />

          <div className="mt-4 space-y-3">
            {part.paragraphs.map((paragraph) => (
              <div key={paragraph.id} className="group relative">
                <p className="text-[14px] leading-8">
                  <Editable
                    value={paragraph.label ?? ""}
                    placeholder="A"
                    multiline={false}
                    onSave={(label) => saveParagraph(paragraph.id, { label })}
                    className="mr-2 font-semibold"
                  />
                  <Editable
                    value={paragraph.text}
                    placeholder="Paragraph text. Write {14} where a gap goes."
                    onSave={(text) => saveParagraph(paragraph.id, { text })}
                  />
                </p>
                <button
                  type="button"
                  onClick={() => run(deleteParagraph, { id: paragraph.id })}
                  aria-label="Delete this paragraph"
                  className="absolute -top-1 -right-1 hidden h-6 w-6 place-items-center rounded-full bg-[var(--well)] text-[13px] text-muted hover:text-[var(--bad)] group-hover:grid"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => run(addParagraph, {})}
            className="mt-4 w-full rounded-[10px] border border-dashed border-line py-3 text-[13px] font-medium text-muted transition-colors hover:border-accent hover:text-link"
          >
            + Add paragraph
          </button>
        </section>

        {/* ---- questions ---- */}
        <section className="border-t border-line bg-panel p-6 lg:border-t-0">
          <Editable
            as="p"
            value={part.instruction}
            placeholder="Instruction for this part, e.g. Questions 1–13"
            onSave={(instruction) => savePart({ instruction })}
            className="mb-4 block text-[13px] leading-6"
          />

          {/* The lettered list, for matching headings and matching features. */}
          {part.options.length > 0 && (
            <div className="mb-6 rounded-site border border-line bg-tint p-4">
              <Editable
                as="p"
                value={part.optionsTitle ?? ""}
                placeholder="List of Headings"
                multiline={false}
                onSave={(optionsTitle) => savePart({ optionsTitle })}
                className="mb-2 block text-center text-[14px] font-semibold"
              />
              <ul className="space-y-0.5 text-[14px]">
                {part.options.map((option) => (
                  <li key={option.id} className="group flex gap-2">
                    <span className="shrink-0 font-semibold">{option.letter})</span>
                    <Editable
                      value={option.text}
                      placeholder="Heading text"
                      onSave={(text) =>
                        run(saveOptions, {
                          optionId: option.id,
                          [`option-${option.id}`]: text,
                        })
                      }
                      className="flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => run(deleteOption, { id: option.id })}
                      aria-label={`Delete option ${option.letter}`}
                      className="hidden shrink-0 text-muted hover:text-[var(--bad)] group-hover:block"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="button"
            onClick={() => run(addOption, {})}
            className="mb-6 text-[12.5px] font-medium text-muted transition-colors hover:text-link"
          >
            + {part.options.length === 0
              ? "Add a lettered list (for matching headings)"
              : "Add an option"}
          </button>

          <div className="space-y-5">
            {questions.map((q) => (
              <QuestionCard
                key={q.id}
                q={q}
                letters={part.options.map((o) => o.letter)}
                onSave={(changed) => saveQuestion(q, changed)}
                onDelete={() => run(deleteQuestion, { id: q.id })}
              />
            ))}
          </div>

          <div className="mt-6 border-t border-line pt-5">
            <p className="mb-2.5 text-[12px] font-semibold tracking-[0.04em] text-muted uppercase">
              Add question {total + 1}
            </p>
            <div className="flex flex-wrap gap-2">
            {KINDS.map((kind) => (
              <button
                key={kind.id}
                type="button"
                onClick={() => run(addQuestion, { kind: kind.id })}
                className="a-btn a-btn--soft a-btn--sm"
              >
                + {kind.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ question -- */

/**
 * One question, laid out the way the candidate sees it, with the answer key
 * shown alongside — the one thing the real page must never show.
 */
function QuestionCard({
  q,
  letters,
  onSave,
  onDelete,
}: {
  q: Q;
  letters: string[];
  onSave: (changed: Record<string, string>) => void;
  onDelete: () => void;
}) {
  return (
    <div className="group relative">
      <div className="flex gap-3">
        <span className="w-6 shrink-0 pt-px text-[14px] font-semibold tabular-nums">
          {q.number}
        </span>

        <div className="min-w-0 flex-1 text-[14px] leading-7">
          {q.kind === "CHOICE" && (
            <>
              <Editable
                value={q.prompt ?? ""}
                placeholder="Question text"
                onSave={(prompt) => onSave({ prompt })}
                className="block"
              />
              <div className="mt-2 space-y-1">
                {[0, 1, 2, 3].map((i) => (
                  <label key={i} className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name={`answer-${q.id}`}
                      checked={q.answerIndex === i}
                      onChange={() => onSave({ answerIndex: String(i) })}
                      title="Mark this as the right answer"
                      className="shrink-0 accent-[var(--accent)]"
                    />
                    <span className="shrink-0 text-muted">
                      {String.fromCharCode(65 + i)}
                    </span>
                    <Editable
                      value={q.choices[i] ?? ""}
                      placeholder={`Option ${String.fromCharCode(65 + i)}`}
                      multiline={false}
                      onSave={(text) =>
                        onSave({ choiceIndex: String(i), choiceText: text })
                      }
                      className="flex-1"
                    />
                  </label>
                ))}
              </div>
            </>
          )}

          {q.kind === "TRUE_FALSE" && (
            <>
              <Editable
                value={q.prompt ?? ""}
                placeholder="Statement"
                onSave={(prompt) => onSave({ prompt })}
                className="block"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {[
                  { value: "TRUE_", label: "True" },
                  { value: "FALSE_", label: "False" },
                  { value: "NO_INFO", label: "Not Given" },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onSave({ answerTf: option.value })}
                    aria-pressed={q.answerTf === option.value}
                    className={`rounded-full px-3 py-1 text-[12.5px] font-medium transition-colors ${
                      q.answerTf === option.value
                        ? "bg-accent text-accent-ink"
                        : "bg-[var(--well)] text-muted hover:text-foreground"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {q.kind === "MATCH" && (
            <div className="flex flex-wrap items-center gap-2">
              <Editable
                value={q.label ?? ""}
                placeholder="Paragraph A"
                multiline={false}
                onSave={(label) => onSave({ label })}
                className="min-w-[8rem]"
              />
              <span className="text-muted">→</span>
              {letters.length === 0 ? (
                <span className="text-[12.5px] text-muted italic">
                  Add a lettered list above first
                </span>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {letters.map((letter) => (
                    <button
                      key={letter}
                      type="button"
                      onClick={() => onSave({ answerLetter: letter })}
                      aria-pressed={q.answerLetter === letter}
                      className={`h-7 w-7 rounded-full text-[12.5px] font-semibold transition-colors ${
                        q.answerLetter === letter
                          ? "bg-accent text-accent-ink"
                          : "bg-[var(--well)] text-muted hover:text-foreground"
                      }`}
                    >
                      {letter}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {q.kind === "GAP" && (
            <>
              <Editable
                value={q.sentence ?? ""}
                placeholder={`Sentence with {${q.number}} where the gap goes — or leave empty if the gap is in the passage`}
                onSave={(sentence) => onSave({ sentence })}
                className="block"
              />
              <p className="mt-1.5 flex flex-wrap items-baseline gap-2 text-[13px]">
                <span className="text-muted">Answer</span>
                <Editable
                  value={q.accepted.join(" / ")}
                  placeholder="the answer / an accepted variant"
                  multiline={false}
                  onSave={(accepted) => onSave({ accepted })}
                  className="font-semibold"
                />
              </p>
              <p className="text-[11.5px] text-[var(--faint)]">
                Separate answers that both earn the mark with /
              </p>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete question ${q.number}`}
          className="hidden h-6 w-6 shrink-0 place-items-center rounded-full text-[13px] text-muted hover:text-[var(--bad)] group-hover:grid"
        >
          ×
        </button>
      </div>
    </div>
  );
}
