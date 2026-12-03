"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import {
  ExamCover,
  PartTabs,
  type Phase,
  RunnerHeader,
  backButton,
  submitButton,
  useExamClock,
  useLeaveFullscreenOnUnmount,
  enterFullscreen,
  leaveFullscreen,
} from "@/components/exam/shell";
import { sectionOf, specFor } from "@/lib/exam/spec";
import type { ReadingPaper } from "@/lib/exam/types";
import { countWords } from "@/lib/exam/words";

/**
 * Sits a Writing paper. Two tasks, one hour, one submission.
 *
 * Nothing here marks the work. Writing is marked against the official
 * criteria, which needs a grader that does not exist yet, so a submission is
 * stored and the candidate is told plainly that it is waiting — rather than
 * being shown an invented band.
 */

type Sent = { id: string } | { error: string } | null;

export function WritingRunner({ paper }: { paper: ReadingPaper }) {
  const spec = useMemo(() => specFor(paper.exam), [paper.exam]);
  const section = sectionOf(spec, "writing");

  const [texts, setTexts] = useState<Record<number, string>>({});
  const [phase, setPhase] = useState<Phase>("ready");
  const [partIndex, setPartIndex] = useState(0);
  const [sent, setSent] = useState<Sent>(null);
  const [sending, setSending] = useState(false);

  const part = paper.parts[partIndex];
  const submitted = phase === "done";

  const words = (number: number) => countWords(texts[number] ?? "");
  const written = paper.parts.reduce((sum, p) => sum + words(p.part), 0);

  /** Hands the whole paper in. Called by the button and by the clock. */
  const submit = useCallback(async () => {
    if (sending) return;
    setSending(true);
    setPhase("done");
    setPartIndex(0);
    void leaveFullscreen();

    const form = new FormData();
    form.set("exam", paper.exam);
    form.set("skill", "writing");
    form.set("slug", paper.slug);
    for (const p of paper.parts) {
      form.set(`text-${p.part}`, texts[p.part] ?? "");
    }

    try {
      const response = await fetch("/api/submissions", {
        method: "POST",
        body: form,
      });
      const body = await response.json();
      setSent(
        response.ok && body.id
          ? { id: body.id }
          : { error: body.error ?? "The submission did not save." },
      );
    } catch {
      setSent({
        error:
          "The submission did not reach the server. Your writing is still on screen — copy it somewhere safe.",
      });
    } finally {
      setSending(false);
    }
  }, [paper, texts, sending]);

  // The clock hands the paper in when it runs out, as the invigilator would.
  const expire = useCallback(() => void submit(), [submit]);
  const [remaining] = useExamClock(paper.seconds, phase === "running", expire);
  useLeaveFullscreenOnUnmount();

  const start = useCallback(async () => {
    await enterFullscreen();
    setPhase("running");
  }, []);

  if (phase === "ready") {
    return (
      <ExamCover
        section={section?.name ?? "Writing"}
        title={paper.title}
        rows={[
          { label: "Tasks", value: String(paper.parts.length) },
          {
            label: "Words asked for",
            value: paper.parts
              .map((p) => p.writing?.wordTarget ?? "?")
              .join(" then "),
          },
          {
            label: "Time allowed",
            value: `${Math.round(paper.seconds / 60)} minutes`,
          },
          { label: "Marking", value: section?.marking ?? "Against the criteria" },
        ]}
        blurb={
          <>
            One hour for both tasks, and you decide how to split it — the real
            paper does the same. Move between tasks freely; nothing is sent
            until you submit.
          </>
        }
        onStart={() => void start()}
        note={
          <>
            This fills the screen and starts the timer. When the hour runs out
            the paper is submitted for you. Press Esc to leave fullscreen — the
            clock keeps running, as it would in the exam.
          </>
        }
      />
    );
  }

  return (
    <div className="flex min-h-full flex-col">
      <RunnerHeader
        title={paper.title}
        backHref={`/test/${paper.exam}/writing`}
        status={`${written} words written`}
        remaining={submitted ? null : remaining}
        action={
          submitted ? (
            <Link href={`/test/${paper.exam}/writing`} className={backButton}>
              Back
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => void submit()}
              disabled={sending}
              className={`${submitButton} disabled:opacity-60`}
            >
              {sending ? "Submitting…" : "Submit paper"}
            </button>
          )
        }
        tabs={
          <PartTabs
            parts={paper.parts}
            current={partIndex}
            onPick={setPartIndex}
            labelFor={(index) => `Task ${paper.parts[index].part}`}
            noteFor={(index) => {
              const p = paper.parts[index];
              const target = p.writing?.wordTarget;
              const count = words(p.part);
              return target ? `${count}/${target}` : `${count}`;
            }}
          />
        }
      />

      {submitted && <Handed sent={sent} sending={sending} exam={paper.exam} />}

      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-2 lg:gap-px lg:bg-line">
        {/* The task */}
        <section className="overflow-y-auto bg-panel p-6 lg:max-h-[calc(100vh-6.1rem)]">
          <h1 className="text-center text-[16px] font-semibold tracking-wide">
            {part.passage.title}
          </h1>

          <p className="mt-5 rounded-site bg-tint px-4 py-3 text-[14px] leading-7">
            {part.instruction}
          </p>

          {part.passage.intro && (
            <p className="mt-4 text-[14px] leading-7 italic">
              {part.passage.intro}
            </p>
          )}

          {part.writing?.imageId && (
            // A chart or diagram the task is about — IELTS Academic Task 1.
            // eslint-disable-next-line @next/next/no-img-element -- a served file id, not a build-time asset
            <img
              src={`/api/media/${part.writing.imageId}`}
              alt="The chart this task asks you to describe"
              className="mt-5 w-full rounded-site border border-line"
            />
          )}

          {part.passage.paragraphs.map((paragraph, index) => (
            <p key={index} className="mt-4 text-[14.5px] leading-7">
              {paragraph.label && (
                <span className="mr-2 font-semibold">{paragraph.label}</span>
              )}
              {paragraph.text}
            </p>
          ))}

          {part.writing && (
            <p className="mt-6 text-[13.5px] font-medium">
              Write at least {part.writing.wordTarget} words.
            </p>
          )}
        </section>

        {/* The answer */}
        <section className="flex flex-col bg-panel p-6 lg:max-h-[calc(100vh-6.1rem)]">
          <Composer
            value={texts[part.part] ?? ""}
            onChange={(value) =>
              setTexts((previous) => ({ ...previous, [part.part]: value }))
            }
            target={part.writing?.wordTarget}
            disabled={submitted}
            label={`Your answer to Task ${part.part}`}
          />
        </section>
      </div>
    </div>
  );
}

/** The textarea, with a live count against what the task asked for. */
function Composer({
  value,
  onChange,
  target,
  disabled,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  target: number | undefined;
  disabled: boolean;
  label: string;
}) {
  const words = countWords(value);
  const short = target !== undefined && words < target;

  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <label
          htmlFor="answer"
          className="text-[12px] font-semibold tracking-[0.04em] text-muted uppercase"
        >
          {label}
        </label>
        <span
          className={`text-[13px] font-semibold tabular-nums ${
            short ? "text-muted" : ""
          }`}
        >
          {words} {words === 1 ? "word" : "words"}
          {target !== undefined && (
            <span className="font-normal text-muted"> of {target}</span>
          )}
        </span>
      </div>

      <textarea
        id="answer"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        // The real paper offers no spellchecker, and leaving one on would mark
        // the candidate's spelling for them.
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
        placeholder="Type your answer here."
        className="mt-2 min-h-[22rem] flex-1 resize-none rounded-site border border-field bg-panel p-4 text-[15px] leading-7 focus:border-link focus:outline-none disabled:bg-tint disabled:text-muted"
      />

      {target !== undefined && short && !disabled && (
        <p className="mt-2 text-[13px] text-muted">
          {target - words} more to reach {target}. Under the limit loses marks
          in the real exam, but you can still hand in what you have.
        </p>
      )}
    </>
  );
}

/** What the candidate sees once the paper is in. */
function Handed({
  sent,
  sending,
  exam,
}: {
  sent: Sent;
  sending: boolean;
  exam: string;
}) {
  return (
    <div className="border-b border-line bg-tint px-4 py-4">
      {sending && (
        <p className="text-[15px] font-semibold">Sending your paper…</p>
      )}

      {!sending && sent && "id" in sent && (
        <>
          <p className="text-[15px] font-semibold">Your paper is in.</p>
          <p className="mt-2 max-w-3xl text-[13px] leading-6 text-muted">
            Writing is marked against the official criteria rather than by
            counting right answers, and onsonCefer cannot do that yet — so no
            band is shown. Nothing here is a score. Your answers are saved
            under{" "}
            <Link
              href={`/account/submissions/${sent.id}`}
              className="font-medium text-link underline"
            >
              this reference
            </Link>
            ; keep the link if you want to read them back.
          </p>
        </>
      )}

      {!sending && sent && "error" in sent && (
        <>
          <p className="text-[15px] font-semibold text-red-700">
            Your paper did not save.
          </p>
          <p className="mt-2 max-w-3xl text-[13px] leading-6 text-muted">
            {sent.error} Everything you wrote is still in the boxes below —
            copy it out before you leave this page.
          </p>
        </>
      )}

      {!sending && !sent && (
        <p className="text-[13px] text-muted">
          <Link href={`/test/${exam}/writing`} className="text-link underline">
            Back to Writing
          </Link>
        </p>
      )}
    </div>
  );
}
