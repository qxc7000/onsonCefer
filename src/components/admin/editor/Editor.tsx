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
    <>
      {/* ------------------------------------------------------- frame -- */}
      <header className="appbar">
        <span className="crumb">
          <Link href="/admin" className="cl">
            Papers
          </Link>
          <span className="muted">/</span>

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
            className="ttl"
          />
        </span>

        <div className="relative">
          <button
            type="button"
            onClick={() => setSettings((was) => !was)}
            aria-expanded={settings}
            aria-label="Paper settings"
            className="btn ico sm"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="5" cy="12" r="1" />
              <circle cx="12" cy="12" r="1" />
              <circle cx="19" cy="12" r="1" />
            </svg>
          </button>
          {settings && (
            <Settings
              paper={paper}
              minutes={minutes(section.seconds)}
              onClose={() => setSettings(false)}
            />
          )}
        </div>

        <span className="badge ed-hide">
          {spec.name} · {section.name}
        </span>

        <span className="flex-1" />

        <span className="progi ed-hide">
          {done} / {target}
          {left > 0 && <span className="muted">{left} to go</span>}
        </span>

        <span className="saved">{saving ? "Saved" : ""}</span>

        <span className="seg">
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
              className={preview === option.on ? "on" : undefined}
            >
              {option.label}
            </button>
          ))}
        </span>

        <form action={setPublished} onSubmit={() => setShowAll(true)}>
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
            className="btn pri sm"
          >
            {paper.published ? "Unpublish" : "Publish"}
          </button>
        </form>
      </header>

      <nav aria-label="Parts" className="ptabs">
        {paper.parts.map((p, i) => {
          const count = p.groups.reduce((n, g) => n + g.questions.length, 0);
          const bad =
            seen && errors.some((e) => partOf(e.where) === p.number);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-current={i === index ? "true" : undefined}
              className={`ptab${i === index ? " on" : ""}`}
            >
              Part {p.number}
              {counted && <span className="ct">{count}</span>}
              {bad && <span className="dot" aria-label="has an error" />}
            </button>
          );
        })}
      </nav>

      {showAll && errors.length > 0 && (
        <div className="border-b border-[var(--bd)] px-4 py-2.5">
          <p className="text-[13px] font-medium text-[var(--red)]">
            {errors.length} to fix before this can be published
          </p>
          <div className="mt-1">
            {errors.slice(0, 8).map((problem, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  const n = partOf(problem.where);
                  if (n) setIndex(n - 1);
                }}
                className="issue"
              >
                <span className="badge">{problem.where}</span>
                {problem.message}
              </button>
            ))}
          </div>
          {warnings.length > 0 && (
            <p className="hint">
              {warnings.length} warning{warnings.length === 1 ? "" : "s"} —
              won&rsquo;t block publishing
            </p>
          )}
        </div>
      )}

      {/* -------------------------------------------------------- body -- */}
      {preview ? (
        <PreviewFrame paperId={paper.id} />
      ) : (
        <div className="two">
          {/* ---- left: what the candidate reads or hears ---- */}
          <section className="paper">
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
                <p className="hint">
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
              className="ptitle"
            />

            <Editable
              as="p"
              value={part.intro ?? ""}
              placeholder="Lead-in, if the paper has one"
              onSave={(intro) => savePart({ intro })}
              className="ce italic"
            />

            <div className="mt-4">
              {part.paragraphs.map((paragraph) => (
                <div key={paragraph.id} className="para group">
                  {paper.skill === "reading" && (
                    <Editable
                      value={paragraph.label ?? ""}
                      placeholder=""
                      multiline={false}
                      onSave={(label) => saveParagraph(paragraph.id, { label })}
                      className="plab"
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
                    className="ce"
                  />
                  <button
                    type="button"
                    onClick={() => run(deleteParagraph, { id: paragraph.id })}
                    aria-label="Delete this paragraph"
                    className="btn ico sm mt-1 opacity-0 group-hover:opacity-100"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => run(addParagraph, {})}
              className="btn out sm mt-2"
            >
              + {paper.skill === "speaking" ? "Add a prompt" : "Add paragraph"}
            </button>

            {paper.skill === "writing" && (
              <div className="sh-wrap mt-7">
                <div className="sh">
                  <h3>Chart or diagram</h3>
                </div>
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
          <section className="side">
            <Editable
              as="p"
              value={part.instruction}
              placeholder="Instruction for this part"
              onSave={(instruction) => savePart({ instruction })}
              className="ce mb-4"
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
                  <div className="card mb-4 p-3.5">
                    <Editable
                      as="p"
                      value={part.optionsTitle ?? ""}
                      placeholder="List of Headings"
                      multiline={false}
                      onSave={(optionsTitle) => savePart({ optionsTitle })}
                      className="ce mb-1.5 text-center font-semibold"
                    />
                    <ul>
                      {part.options.map((option) => (
                        <li key={option.id} className="orow group">
                          <span className="olet">{option.letter}</span>
                          <Editable
                            value={option.text}
                            placeholder="Heading"
                            onSave={(text) =>
                              run(saveOptions, {
                                optionId: option.id,
                                [`option-${option.id}`]: text,
                              })
                            }
                            className="ce"
                          />
                          <button
                            type="button"
                            onClick={() => run(deleteOption, { id: option.id })}
                            aria-label={`Delete option ${option.letter}`}
                            className="btn ico sm opacity-0 group-hover:opacity-100"
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                    <p className="hint">
                      {part.options.length} options ·{" "}
                      {questions.filter((q) => q.kind === "MATCH").length} questions
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => run(addOption, {})}
                  className="btn out sm mb-4"
                >
                  + {part.options.length === 0 ? "Lettered list (for matching)" : "Option"}
                </button>

                <div className="card qc">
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

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="muted sm mr-1">Add {done + 1}</span>
                  {KINDS.map((kind) => (
                    <button
                      key={kind.id}
                      type="button"
                      onClick={() => run(addQuestion, { kind: kind.id })}
                      className="btn out sm"
                    >
                      {kind.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {seen && visible.length > 0 && (
              <ul className="mt-4">
                {visible
                  .filter(
                    (p) =>
                      partOf(p.where) === part.number &&
                      questionOf(p.where) === null,
                  )
                  .map((problem, i) => (
                    <li key={i} className="err">
                      {problem.message}
                    </li>
                  ))}
              </ul>
            )}

            {warnings.some(
              (p) =>
                partOf(p.where) === part.number && questionOf(p.where) === null,
            ) && (
              <ul className="mt-2">
                {warnings
                  .filter(
                    (p) =>
                      partOf(p.where) === part.number &&
                      questionOf(p.where) === null,
                  )
                  .map((problem, i) => (
                    <li key={i} className="err w">
                      {problem.message}
                    </li>
                  ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}

/* -------------------------------------------------------------- pieces -- */

/** The candidate's answer box, shown but not usable — it is theirs, not yours. */
function WritingSide({ words, time }: { words: number | null; time: string }) {
  return (
    <div className="card wbox grid place-items-center p-6 text-center">
      <div>
        <p className="muted sm">Candidates type their answer here</p>
        <p className="hint">
          {words ?? "—"} words · {time} for both tasks
        </p>
      </div>
    </div>
  );
}

function SpeakingSide({ prep, speak }: { prep: number | null; speak: number | null }) {
  return (
    <div className="card grid place-items-center p-6 text-center">
      <div>
        <p className="muted sm">Candidates record their answer here</p>
        <p className="hint">
          {prep ? `${prep}s to prepare · ` : ""}
          {speak ? `${speak}s to talk` : "no timings set"}
        </p>
      </div>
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
    <div className="pop">
      <h4>Paper settings</h4>
      <form action={updatePaper}>
        <input type="hidden" name="id" value={paper.id} />
        <input type="hidden" name="title" value={paper.title} />
        <input type="hidden" name="minutes" value={Math.round(paper.seconds / 60)} />

        <div className="field">
          <label className="lbl" htmlFor="slug">
            Web address
          </label>
          <input
            id="slug"
            name="slug"
            defaultValue={paper.slug}
            className="input font-mono text-[13px]"
          />
        </div>

        <div className="field">
          <label className="lbl" htmlFor="summary">
            Summary
          </label>
          <input
            id="summary"
            name="summary"
            defaultValue={paper.summary}
            className="input"
          />
          <p className="hint">Shown under the title in the list of papers.</p>
        </div>

        <p className="hint">{minutes}, set by the exam.</p>

        <div className="ft">
          <button type="button" onClick={onClose} className="btn out sm">
            Cancel
          </button>
          <button type="submit" className="btn pri sm">
            Save
          </button>
        </div>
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
