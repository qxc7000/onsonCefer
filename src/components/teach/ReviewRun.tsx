"use client";

// A teacher reading a mock the way a candidate meets it, part by part.
//
// Not an attempt: no clock, no sitting, no score kept, nothing that
// reaches a result. What it adds to the candidate's view is the Listening
// script, the answers, and a verdict box at the end of every part.
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Loader2, X } from "lucide-react";
import { buttonClass, cx } from "@/components/ui/button-styles";
import type { ReadingPaper } from "@/lib/exam/types";

const card = "rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]";

export type Verdict = { good: boolean; comment: string | null };

export function ReviewRun({
  paper,
  scripts,
  already,
  save,
  mayJudge = true,
}: {
  paper: ReadingPaper;
  /** Listening scripts by part number. Staff only; never in a candidate's runner. */
  scripts: Record<number, string>;
  /** What this teacher already said, by part number. */
  already: Record<number, Verdict>;
  save: (part: number, good: boolean, comment: string) => Promise<void>;
  /**
   * False for the owner, who reads the paper here but does not review it:
   * a verdict belongs to a teacher, and a Review row is keyed to a
   * Student, which the owner's account is not.
   */
  mayJudge?: boolean;
}) {
  const [at, setAt] = useState(0);
  const [verdicts, setVerdicts] = useState(already);
  const part = paper.parts[at];

  if (!part) return null;

  return (
    <div className="mx-auto max-w-3xl">
      {/* Jumping about is the point: a reviewer reads where they like,
          and nothing here is timed. */}
      <nav aria-label="Parts" className="mt-4 flex flex-wrap gap-1.5">
        {paper.parts.map((p, i) => {
          const said = verdicts[p.part];
          return (
            <button
              key={p.part}
              type="button"
              onClick={() => setAt(i)}
              aria-current={i === at ? "true" : undefined}
              className={cx(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium ring-1 ring-inset transition-colors",
                i === at
                  ? "bg-zinc-900 text-white ring-zinc-900"
                  : "bg-white text-zinc-700 ring-zinc-950/10 hover:bg-zinc-50",
              )}
            >
              Part {p.part}
              {said ? (
                said.good ? (
                  <Check className="size-3.5 text-emerald-500" />
                ) : (
                  <X className="size-3.5 text-amber-500" />
                )
              ) : null}
            </button>
          );
        })}
      </nav>

      <article className={cx(card, "mt-4 p-6")}>
        {part.instruction ? (
          <p className="text-[14px] font-medium leading-relaxed text-zinc-700">{part.instruction}</p>
        ) : null}
        {part.passage.title ? (
          <h2 className="mt-3 text-[20px] font-semibold tracking-[-0.01em] text-zinc-950">{part.passage.title}</h2>
        ) : null}
        {part.passage.intro ? <p className="mt-2 text-[15px] text-zinc-600">{part.passage.intro}</p> : null}

        {part.passage.paragraphs.map((paragraph, i) => (
          <p key={i} className="mt-3 text-[15px] leading-[1.8] text-zinc-800">
            {paragraph.label ? <b className="mr-2 font-semibold text-zinc-500">{paragraph.label}</b> : null}
            {paragraph.text}
          </p>
        ))}

        {part.options && part.options.length > 0 ? (
          <div className="mt-4 rounded-lg bg-zinc-50 p-4 ring-1 ring-inset ring-zinc-950/[0.06]">
            {part.optionsTitle ? <p className="text-[13px] font-semibold text-zinc-700">{part.optionsTitle}</p> : null}
            <ul className="mt-1.5 space-y-1 text-[14px] text-zinc-700">
              {part.options.map((o) => (
                <li key={o.letter}>
                  <b className="font-semibold">{o.letter}</b> {o.text}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* The questions, with their answers — a reviewer is checking the
            key as much as the wording. */}
        {part.groups.map((group, gi) => (
          <section key={gi} className="mt-5">
            {group.instruction ? (
              <p className="text-[13px] font-medium text-zinc-500">{group.instruction}</p>
            ) : null}
            <ol className="mt-2 space-y-2">
              {group.questions.map((q) => (
                <li key={q.number} className="text-[15px] text-zinc-800">
                  <b className="mr-1.5 font-semibold tabular-nums text-zinc-500">{q.number}</b>
                  {q.kind === "choice" || q.kind === "trueFalse"
                    ? q.prompt
                    : q.kind === "match"
                      ? q.label
                      : (q.sentence ?? "")}
                  {q.kind === "choice" ? (
                    <ul className="mt-1 space-y-0.5 pl-6 text-[14px]">
                      {q.options.map((option, oi) => (
                        <li key={oi} className={oi === q.answer ? "font-semibold text-emerald-700" : "text-zinc-600"}>
                          {String.fromCharCode(65 + oi)}. {option}
                          {oi === q.answer ? " ✓" : ""}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-[13px] font-semibold text-emerald-700">
                      {q.kind === "trueFalse" ? q.answer : q.kind === "match" ? q.answer : q.accepted.join(" / ")}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </section>
        ))}

        {/* The script sits under the questions, as asked, and only ever
            on this screen. A candidate is meant to be listening. */}
        {scripts[part.part] ? (
          <details className="mt-6 rounded-lg bg-zinc-50 p-4 ring-1 ring-inset ring-zinc-950/[0.06]" open>
            <summary className="cursor-pointer text-[13px] font-semibold text-zinc-700">
              Recording script — part {part.part}
            </summary>
            <pre className="mt-3 whitespace-pre-wrap font-sans text-[14px] leading-relaxed text-zinc-700">
              {scripts[part.part]}
            </pre>
          </details>
        ) : null}
      </article>

      {mayJudge ? (
        <VerdictBox
          key={part.part}
          part={part.part}
          saved={verdicts[part.part]}
          onSaved={(v) => setVerdicts((all) => ({ ...all, [part.part]: v }))}
          save={save}
        />
      ) : (
        <p className={cx(card, "mt-4 px-5 py-4 text-[13px] text-zinc-500")}>
          Reading only. The verdict on each part is the teacher&apos;s — what they
          said is under Feedback on the paper.
        </p>
      )}

      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          disabled={at === 0}
          onClick={() => setAt(at - 1)}
          className={buttonClass("outline", "md")}
        >
          <ArrowLeft />
          Previous part
        </button>
        {at + 1 < paper.parts.length ? (
          <button type="button" onClick={() => setAt(at + 1)} className={buttonClass("primary", "md")}>
            Next part
            <ArrowRight />
          </button>
        ) : (
          <Link href="/teach/review" className={buttonClass("primary", "md")}>
            Done
          </Link>
        )}
      </div>
    </div>
  );
}

/** Good or needs changes, with somewhere to say why. */
function VerdictBox({
  part,
  saved,
  onSaved,
  save,
}: {
  part: number;
  saved?: Verdict;
  onSaved: (v: Verdict) => void;
  save: (part: number, good: boolean, comment: string) => Promise<void>;
}) {
  const [comment, setComment] = useState(saved?.comment ?? "");
  const [busy, setBusy] = useState<"good" | "bad" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async (good: boolean) => {
    setBusy(good ? "good" : "bad");
    setError(null);
    try {
      await save(part, good, comment);
      onSaved({ good, comment: comment.trim() || null });
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't save.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={cx(card, "mt-4 p-5")}>
      <p className="text-[15px] font-semibold text-zinc-950">How is part {part}?</p>
      {saved ? (
        <p className="mt-1 text-[13px] text-zinc-500">
          You said {saved.good ? "it is good" : "it needs changes"}. Pressing again replaces that.
        </p>
      ) : null}

      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={3}
        placeholder="Anything to say? Optional."
        className="mt-3 w-full rounded-lg px-3 py-2 text-[15px] text-zinc-900 outline-none ring-1 ring-inset ring-zinc-950/10 focus:ring-2 focus:ring-blue-600"
      />

      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void send(true)}
          disabled={busy !== null}
          className={buttonClass(saved?.good ? "primary" : "outline", "md")}
        >
          {busy === "good" ? <Loader2 className="animate-spin" /> : <Check />}
          Good
        </button>
        <button
          type="button"
          onClick={() => void send(false)}
          disabled={busy !== null}
          className={buttonClass(saved && !saved.good ? "primary" : "outline", "md")}
        >
          {busy === "bad" ? <Loader2 className="animate-spin" /> : <X />}
          Needs changes
        </button>
      </div>
    </div>
  );
}
