"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AttachFile } from "@/components/admin/AttachFile";
import { Editable } from "@/components/admin/Editable";
import { Question } from "./Question";
import { KINDS, type Paper } from "./types";
import {
  addOption,
  addParagraph,
  addQuestion,
  attachFile,
  deleteOption,
  deleteParagraph,
  deleteQuestion,
  patchQuestion,
  saveOptions,
  saveParagraphs,
  setPublished,
  updatePaper,
  updatePart,
} from "@/lib/admin/actions";
import { shapeOf, specFor, trueFalseLabels } from "@/lib/exam/spec";

const minutes = (seconds: number) => `${Math.round(seconds / 60)} min`;

/**
 * The question a problem is about, from the place the validator names it.
 *
 * `where` reads "Part 2 · question 17". Parsing it here rather than
 * threading ids through the validator keeps the validator a pure function of
 * the paper, which is what makes it trustworthy.
 */
const questionOf = (where: string): number | null => {
  const hit = /question (\d+)/.exec(where);
  return hit ? Number(hit[1]) : null;
};

const partOf = (where: string): number | null => {
  const hit = /^Part (\d+)/.exec(where);
  return hit ? Number(hit[1]) : null;
};

/**
 * One paper, edited on the page it will be sat on.
 *
 * Everything about a paper is here — its content, its files, its settings,
 * what the validator thinks of it, and publishing. There is nowhere else to
 * go, because a separate page for any of those is a page you have to find.
 */
export function Editor({ paper }: { paper: Paper }) {
  const router = useRouter();
  const [saving, startSaving] = useTransition();
  const [index, setIndex] = useState(0);
  const [preview, setPreview] = useState(paper.published);
  const [settings, setSettings] = useState(false);
  /** Errors stay quiet until a field has been left, or Publish was pressed. */
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState(false);

  const spec = specFor(paper.exam);
  const section = shapeOf(spec, paper.skill);
  const part = paper.parts[Math.min(index, paper.parts.length - 1)];
  const counted = section.questions > 0;

  const done = counted
    ? paper.parts.reduce(
        (n, p) => n + p.groups.reduce((m, g) => m + g.questions.length, 0),
        0,
      )
    : paper.parts.filter(
        (p) => p.title.trim() !== "" || p.paragraphs.length > 0,
      ).length;
  const target = counted ? section.questions : section.parts;
  const left = target - done;

  const errors = paper.problems.filter((p) => p.level === "error");
  const warnings = paper.problems.filter((p) => p.level === "warning");

  // ⌘1–6 moves between parts, ⌘E flips to the candidate's view.
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() === "e") {
        event.preventDefault();
        setPreview((was) => !was);
        return;
      }
      const n = Number(event.key);
      if (Number.isInteger(n) && n >= 1 && n <= paper.parts.length) {
        event.preventDefault();
        setIndex(n - 1);
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [paper.parts.length]);

  const run = (
    action: (data: FormData) => Promise<void>,
    fields: Record<string, string>,
  ) => {
    const data = new FormData();
    data.set("paperId", paper.id);
    data.set("partId", part.id);
    for (const [key, value] of Object.entries(fields)) data.set(key, value);
    setTouched((was) => new Set(was).add(part.id));
    startSaving(async () => {
      await action(data);
      router.refresh();
    });
  };

  const savePart = (changed: Record<string, string>) =>
    run(updatePart, { id: part.id, ...changed });

  const saveParagraph = (id: string, changed: { label?: string; text?: string }) => {
    const existing = part.paragraphs.find((p) => p.id === id);
    run(saveParagraphs, {
      paragraphId: id,
      [`label-${id}`]: changed.label ?? existing?.label ?? "",
      [`text-${id}`]: changed.text ?? existing?.text ?? "",
    });
  };

  // Not memoised by hand: the compiler does it, and a manual useMemo here
  // blocks it from optimising the whole component.
  const words = trueFalseLabels(spec, "information");
  const tfLabels = [
    { value: "TRUE_", label: words.true },
    { value: "FALSE_", label: words.false },
    { value: "NO_INFO", label: words.notGiven },
  ];

  const questions = part.groups.flatMap((g) => g.questions);
  const letters = part.options.map((o) => o.letter);
  const seen = showAll || touched.has(part.id);

  /** Problems the operator has earned the right to see. */
  const visible = seen ? errors : [];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* ------------------------------------------------------- frame -- */}
      <header className="sticky top-0 z-20 border-b border-line bg-panel/92 backdrop-blur-xl">
        <div className="flex h-11 items-center gap-3 px-4">
          <Link
            href="/admin"
            aria-label="All papers"
            className="shrink-0 text-[14px] text-muted transition-colors hover:text-foreground"
          >
            ←
          </Link>

          <Editable
            value={paper.title}
            placeholder="Untitled paper"
            multiline={false}
            onSave={(title) =>
              startSaving(async () => {
                const data = new FormData();
                data.set("id", paper.id);
                data.set("title", title);
                data.set("slug", paper.slug);
                data.set("summary", paper.summary);
                data.set("minutes", String(Math.round(paper.seconds / 60)));
                await updatePaper(data);
                router.refresh();
              })
            }
            className="min-w-0 truncate text-[14px] font-semibold"
          />

          <button
            type="button"
            onClick={() => setSettings((was) => !was)}
            aria-expanded={settings}
            aria-label="Paper settings"
            className="shrink-0 rounded px-1 text-[15px] leading-none text-[var(--faint)] hover:text-foreground"
          >
            ⋯
          </button>

          <span className="hidden shrink-0 text-[12px] text-[var(--faint)] sm:inline">
            {spec.name} · {section.name}
          </span>

          <span className="ml-auto flex items-center gap-3">
            <span className="a-num hidden text-[12.5px] text-muted sm:inline">
              {done} / {target}
              {left > 0 && (
                <span className="text-[var(--faint)]"> · {left} to go</span>
              )}
            </span>
            <span
              className={`text-[11.5px] text-[var(--faint)] transition-opacity ${saving ? "opacity-100" : "opacity-0"}`}
            >
              Saved
            </span>

            <span className="flex rounded-full bg-[var(--well)] p-0.5 text-[12px]">
              {[
                { on: false, label: "Edit" },
                { on: true, label: "Preview" },
              ].map((option) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => setPreview(option.on)}
                  disabled={paper.published && !option.on}
                  aria-pressed={preview === option.on}
                  className={`rounded-full px-2.5 py-0.5 transition-colors disabled:opacity-40 ${
                    preview === option.on
                      ? "bg-[var(--card)] font-medium shadow-[var(--shadow)]"
                      : "text-muted"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </span>

            <form
              action={setPublished}
              onSubmit={() => setShowAll(true)}
              className="shrink-0"
            >
              <input type="hidden" name="id" value={paper.id} />
              <input
                type="hidden"
                name="publish"
                value={String(!paper.published)}
              />
              <button
                type="submit"
                onClick={(event) => {
                  if (!paper.published && errors.length > 0) {
                    event.preventDefault();
                    setShowAll(true);
                  }
                }}
                className="a-btn a-btn--primary a-btn--sm"
              >
                {paper.published ? "Unpublish" : "Publish"}
              </button>
            </form>
          </span>
        </div>

        <nav
          aria-label="Parts"
          className="flex gap-0.5 overflow-x-auto px-3 pb-1.5"
        >
          {paper.parts.map((p, i) => {
            const count = p.groups.reduce((n, g) => n + g.questions.length, 0);
            const bad =
              seen &&
              errors.some((e) => e.where.startsWith(`Part ${p.number}`));
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-current={i === index ? "true" : undefined}
                className={`flex shrink-0 items-baseline gap-1.5 rounded-[7px] px-2.5 py-1 text-[12.5px] transition-colors ${
                  i === index
                    ? "bg-[var(--well)] font-medium"
                    : "text-muted hover:text-foreground"
                }`}
              >
                Part {p.number}
                {p.title.trim() !== "" && (
                  <span className="hidden max-w-[10rem] truncate text-[11.5px] text-[var(--faint)] md:inline">
                    {p.title}
                  </span>
                )}
                {counted && <span className="a-num text-[11px] text-[var(--faint)]">{count}</span>}
                {bad && <span className="h-1 w-1 rounded-full bg-[var(--bad)]" />}
              </button>
            );
          })}
        </nav>

        {settings && (
          <Settings
            paper={paper}
            minutes={minutes(section.seconds)}
            onClose={() => setSettings(false)}
          />
        )}

        {showAll && errors.length > 0 && (
          <div className="border-t border-line bg-[var(--card)] px-4 py-2.5">
            <p className="text-[12.5px] font-medium text-[var(--bad)]">
              {errors.length} to fix before this can be published
            </p>
            <ul className="mt-1 space-y-0.5">
              {errors.slice(0, 8).map((problem, i) => (
                <li key={i} className="text-[12.5px] text-muted">
                  <span className="font-medium">{problem.where}</span>{" "}
                  {problem.message}
                </li>
              ))}
            </ul>
            {warnings.length > 0 && (
              <p className="mt-1.5 text-[12px] text-[var(--faint)]">
                {warnings.length} warning
                {warnings.length === 1 ? "" : "s"} — won&rsquo;t block publishing
              </p>
            )}
          </div>
        )}
      </header>

      {/* -------------------------------------------------------- body -- */}
      {preview ? (
        <PreviewFrame paperId={paper.id} />
      ) : (
        <div className="flex flex-1 flex-col lg:grid lg:grid-cols-2 lg:gap-px lg:bg-line">
          {/* ---- left: what the candidate reads or hears ---- */}
          <section className="bg-panel px-6 py-7">
            {paper.skill === "listening" && (
              <div className="mb-6">
                <AttachFile
                  kind="audio"
                  partId={part.id}
                  paperId={paper.id}
                  current={part.audioId}
                  currentName={part.audioName}
                  onAttached={attachFile}
                />
                <p className="mt-1.5 text-[11.5px] text-[var(--faint)]">
                  {section.audioPlays === 1
                    ? "Played once"
                    : section.audioPlays === 2
                      ? "Played twice"
                      : `Played ${section.audioPlays} times`}
                  {part.number === paper.parts.length &&
                    section.transferSeconds > 0 &&
                    ` · ${minutes(section.transferSeconds)} to transfer afterwards`}
                </p>
              </div>
            )}

            <Editable
              as="h1"
              value={part.title}
              placeholder={
                paper.skill === "writing"
                  ? `TASK ${part.number}`
                  : paper.skill === "speaking"
                    ? `PART ${part.number}`
                    : "PASSAGE TITLE"
              }
              multiline={false}
              onSave={(title) => savePart({ title })}
              className="exam-type block text-center text-[19px] font-semibold"
            />

            <Editable
              as="p"
              value={part.intro ?? ""}
              placeholder="Lead-in, if the paper has one"
              onSave={(intro) => savePart({ intro })}
              className="exam-type mt-3 block text-[15px] leading-7 italic"
            />

            <div className={`mt-4 ${paper.skill === "speaking" ? "space-y-1" : "space-y-3"}`}>
              {part.paragraphs.map((paragraph) => (
                <div key={paragraph.id} className="group relative">
                  <p className="exam-type text-[15.5px] leading-[1.75]">
                    {paper.skill === "reading" && (
                      <Editable
                        value={paragraph.label ?? ""}
                        placeholder="A"
                        multiline={false}
                        onSave={(label) => saveParagraph(paragraph.id, { label })}
                        className="mr-2 font-semibold"
                      />
                    )}
                    <Editable
                      value={paragraph.text}
                      placeholder={
                        paper.skill === "speaking"
                          ? "A question the examiner asks"
                          : paper.skill === "writing"
                            ? "The task"
                            : "Text. Write {14} where a gap goes."
                      }
                      onSave={(text) => saveParagraph(paragraph.id, { text })}
                    />
                  </p>
                  <button
                    type="button"
                    onClick={() => run(deleteParagraph, { id: paragraph.id })}
                    aria-label="Delete"
                    className="absolute top-1 -right-1 hidden h-5 w-5 place-items-center rounded text-[13px] text-[var(--faint)] hover:text-[var(--bad)] group-hover:grid"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => run(addParagraph, {})}
              className="mt-3 text-[12.5px] text-muted transition-colors hover:text-link"
            >
              + {paper.skill === "speaking" ? "Add a prompt" : "Add paragraph"}
            </button>

            {paper.skill === "writing" && (
              <div className="mt-7 border-t border-line pt-5">
                <p className="mb-1.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--faint)] uppercase">
                  Chart or diagram
                </p>
                <AttachFile
                  kind="image"
                  partId={part.id}
                  paperId={paper.id}
                  current={part.imageId}
                  currentName={part.imageName}
                  onAttached={attachFile}
                />
              </div>
            )}
          </section>

          {/* ---- right: what the candidate does ---- */}
          <section className="border-t border-line bg-panel px-6 py-7 lg:border-t-0">
            <Editable
              as="p"
              value={part.instruction}
              placeholder="Instruction for this part"
              onSave={(instruction) => savePart({ instruction })}
              className="exam-type mb-5 block text-[14px] leading-6"
            />

            {paper.skill === "writing" && (
              <WritingSide
                words={part.wordTarget}
                time={minutes(section.seconds)}
              />
            )}

            {paper.skill === "speaking" && (
              <SpeakingSide
                prep={part.prepSeconds}
                speak={part.speakSeconds}
              />
            )}

            {counted && (
              <>
                {part.options.length > 0 && (
                  <div className="mb-5 rounded-[10px] bg-[var(--well)] px-4 py-3">
                    <Editable
                      as="p"
                      value={part.optionsTitle ?? ""}
                      placeholder="List of Headings"
                      multiline={false}
                      onSave={(optionsTitle) => savePart({ optionsTitle })}
                      className="mb-1.5 block text-center text-[13px] font-semibold"
                    />
                    <ul className="exam-type space-y-0.5 text-[14.5px]">
                      {part.options.map((option) => (
                        <li key={option.id} className="group flex gap-2">
                          <span className="shrink-0 font-semibold">
                            {option.letter})
                          </span>
                          <Editable
                            value={option.text}
                            placeholder="Heading"
                            onSave={(text) =>
                              run(saveOptions, {
                                optionId: option.id,
                                [`option-${option.id}`]: text,
                              })
                            }
                            className="min-w-0 flex-1"
                          />
                          <button
                            type="button"
                            onClick={() => run(deleteOption, { id: option.id })}
                            aria-label={`Delete option ${option.letter}`}
                            className="hidden shrink-0 text-[var(--faint)] hover:text-[var(--bad)] group-hover:block"
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                    <p className="a-num mt-2 text-[11.5px] text-[var(--faint)]">
                      {part.options.length} options ·{" "}
                      {questions.filter((q) => q.kind === "MATCH").length}{" "}
                      questions
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => run(addOption, {})}
                  className="mb-5 block text-[12.5px] text-muted transition-colors hover:text-link"
                >
                  + {part.options.length === 0 ? "Lettered list (for matching)" : "Option"}
                </button>

                <div className="divide-y divide-line border-y border-line">
                  {questions.map((q) => (
                    <Question
                      key={q.id}
                      q={q}
                      letters={letters}
                      tfLabels={tfLabels}
                      problems={
                        seen
                          ? paper.problems.filter(
                              (p) => questionOf(p.where) === q.number,
                            )
                          : paper.problems.filter(
                              (p) =>
                                p.level === "warning" &&
                                questionOf(p.where) === q.number,
                            )
                      }
                      onSave={(changed) => run(patchQuestion, { id: q.id, ...changed })}
                      onDelete={() => run(deleteQuestion, { id: q.id })}
                      onEnter={() => run(addQuestion, { kind: q.kind })}
                    />
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11.5px] text-[var(--faint)]">
                    Add {done + 1}
                  </span>
                  {KINDS.map((kind) => (
                    <button
                      key={kind.id}
                      type="button"
                      onClick={() => run(addQuestion, { kind: kind.id })}
                      className="rounded-full px-2.5 py-1 text-[12px] text-muted ring-1 ring-[var(--field)] transition-colors ring-inset hover:text-foreground hover:ring-[var(--accent)]"
                    >
                      {kind.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {seen && visible.length > 0 && (
              <ul className="mt-6 space-y-1 border-t border-line pt-4">
                {visible
                  .filter(
                    (p) =>
                      partOf(p.where) === part.number &&
                      questionOf(p.where) === null,
                  )
                  .map((problem, i) => (
                    <li key={i} className="text-[12.5px] text-[var(--bad)]">
                      {problem.message}
                    </li>
                  ))}
              </ul>
            )}

            {warnings.some(
              (p) =>
                partOf(p.where) === part.number && questionOf(p.where) === null,
            ) && (
              <ul className="mt-3 space-y-1">
                {warnings
                  .filter(
                    (p) =>
                      partOf(p.where) === part.number &&
                      questionOf(p.where) === null,
                  )
                  .map((problem, i) => (
                    <li key={i} className="text-[12px] text-[var(--faint)]">
                      {problem.message}
                    </li>
                  ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------- pieces -- */

/** The candidate's answer box, shown but not usable — it is theirs, not yours. */
function WritingSide({ words, time }: { words: number | null; time: string }) {
  return (
    <div className="rounded-[10px] border border-dashed border-line px-4 py-6 text-center">
      <p className="text-[12.5px] text-[var(--faint)]">
        The candidate writes here
      </p>
      <p className="a-num mt-1 text-[12px] text-[var(--faint)]">
        {words ?? "—"} words · {time} for both tasks
      </p>
    </div>
  );
}

function SpeakingSide({ prep, speak }: { prep: number | null; speak: number | null }) {
  return (
    <div className="rounded-[10px] border border-dashed border-line px-4 py-6 text-center">
      <p className="text-[12.5px] text-[var(--faint)]">
        The candidate speaks here
      </p>
      <p className="a-num mt-1 text-[12px] text-[var(--faint)]">
        {prep ? `${prep}s to prepare · ` : ""}
        {speak ? `${speak}s to talk` : "no timings set"}
      </p>
    </div>
  );
}

/** Slug and summary, on the page rather than a screen of their own. */
function Settings({
  paper,
  minutes,
  onClose,
}: {
  paper: Paper;
  minutes: string;
  onClose: () => void;
}) {
  return (
    <div className="border-t border-line bg-[var(--card)] px-4 py-3">
      <form action={updatePaper} className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="id" value={paper.id} />
        <input type="hidden" name="title" value={paper.title} />
        <input type="hidden" name="minutes" value={Math.round(paper.seconds / 60)} />
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold tracking-[0.06em] text-[var(--faint)] uppercase">
            Web address
          </span>
          <input
            name="slug"
            defaultValue={paper.slug}
            className="a-input w-56 font-mono text-[12.5px]"
          />
        </label>
        <label className="flex min-w-[14rem] flex-1 flex-col gap-1">
          <span className="text-[11px] font-semibold tracking-[0.06em] text-[var(--faint)] uppercase">
            Summary
          </span>
          <input
            name="summary"
            defaultValue={paper.summary}
            className="a-input text-[12.5px]"
          />
        </label>
        <span className="pb-2 text-[12px] text-[var(--faint)]">{minutes}</span>
        <button type="submit" className="a-btn a-btn--soft a-btn--sm">
          Save
        </button>
        <button
          type="button"
          onClick={onClose}
          className="pb-2 text-[12px] text-muted hover:text-foreground"
        >
          Close
        </button>
      </form>
    </div>
  );
}

/** The candidate's own page, in the same place, rather than a page away. */
function PreviewFrame({ paperId }: { paperId: string }) {
  return (
    <iframe
      title="Preview"
      src={`/admin/papers/${paperId}/as-candidate`}
      className="min-h-[calc(100vh-5.25rem)] w-full flex-1 border-0 bg-panel"
    />
  );
}
