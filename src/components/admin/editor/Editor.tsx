"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Field } from "./Field";
import { Question } from "./Question";
import { Passage, Speaking, Writing } from "./Sections";
import { KINDS, type Paper } from "./types";
import type { ReadingPaper } from "@/lib/exam/types";
import {
  addOption,
  addParagraph,
  addQuestion,
  attachFile,
  attachSpeakingImage,
  deleteOption,
  deleteParagraph,
  deletePaper,
  deleteQuestion,
  patchQuestion,
  saveOptions,
  saveParagraphs,
  markPaperInUse,
  setFreeSample,
  setForReview,
  setPublished,
  unpublishPaper,
  updateGroup,
  updatePaper,
  updatePart,
} from "@/lib/admin/actions";
import { PaperRunner } from "@/components/PaperRunner";
import { SpeakingCentre } from "@/components/centre/SpeakingCentre";
import { WritingOnPaper } from "@/components/centre/WritingOnPaper";
import { Toast, useToast } from "@/components/admin/ui";
import { useReveal } from "@/components/ui/reveal";
import { shapeOf, specFor, trueFalseLabels } from "@/lib/exam/spec";

/** Which part a problem is about, from the place the validator names it. */
const partOf = (where: string) => {
  const hit = /^Part (\d+)/.exec(where);
  return hit ? Number(hit[1]) : null;
};

/** Which question, where the validator names one. */
const questionOf = (where: string) => {
  const hit = /question (\d+)/.exec(where);
  return hit ? Number(hit[1]) : null;
};

const KIND_NAME: Record<string, string> = {
  CHOICE: "Multiple choice",
  TRUE_FALSE: "True / False / Not Given",
  MATCH: "Matching",
  GAP: "Gap fill",
};

/**
 * One paper, edited on the page it will be sat on.
 *
 * Everything about a paper is here — its content, its files, its settings,
 * what the validator thinks of it, and publishing. There is nowhere else to
 * go, because a second screen is a screen you have to find.
 */
export function Editor({
  paper,
  domain,
}: {
  paper: Paper;
  /** The same paper in the shape the candidate's components read. */
  domain: ReadingPaper;
}) {
  const router = useRouter();
  const [saving, startSaving] = useTransition();
  const [index, setIndex] = useState(0);
  const [preview, setPreview] = useState(paper.published);
  const [pop, setPop] = useState<null | "meta" | "pub">(null);
  /** Opens paper settings with the unpublish confirm already showing. */
  const [unpublishFirst, setUnpublishFirst] = useState(false);
  // The panel's own toast, so "Published" is said the same way here as
  // everywhere else in the admin.
  const { msg: toast, say: setToast } = useToast();
  // Both popovers open and close the same way as every other surface.
  const meta = useReveal(pop === "meta");
  const pub = useReveal(pop === "pub");
  // One wash behind whichever of the two is open.
  const scrim = useReveal(pop !== null);
  /** Errors stay quiet until a field has been left, or Publish was pressed. */
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const bar = useRef<HTMLElement>(null);

  const spec = specFor(paper.exam);
  const section = shapeOf(spec, paper.skill);
  const part = paper.parts[Math.min(index, paper.parts.length - 1)];
  const counted = section.questions > 0;
  const live = paper.published;

  const done = counted
    ? paper.parts.reduce(
        (n, p) => n + p.groups.reduce((m, g) => m + g.questions.length, 0),
        0,
      )
    : paper.parts.filter((p) => p.title.trim() !== "" || p.paragraphs.length > 0)
        .length;
  // A sample is measured against itself: it is one short part, not the
  // exam, and "6 / 35" on a finished sample reads as broken.
  const target = paper.freeSample
    ? (counted ? done : paper.parts.length) || 1
    : counted
      ? section.questions
      : section.parts;

  const errors = paper.problems.filter((p) => p.level === "error");
  const warnings = paper.problems.filter((p) => p.level === "warning");
  const seen = showAll || touched.has(part.id);

  // ⌘1–6 moves between parts, ⌘E shows the candidate's view.
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() === "e") {
        event.preventDefault();
        setPreview((was) => (live ? true : !was));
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
  }, [paper.parts.length, live]);

  // Clicking away closes whichever popover is open.
  useEffect(() => {
    if (!pop) return;
    const away = (event: MouseEvent) => {
      if (bar.current && !bar.current.contains(event.target as Node)) setPop(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPop(null);
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [pop]);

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

  const words = trueFalseLabels(spec, "information");
  const tfLabels = [
    { value: "TRUE_", label: words.true },
    { value: "FALSE_", label: words.false },
    { value: "NO_INFO", label: words.notGiven },
  ];

  const letters = part.options.map((o) => o.letter);
  const here = (p: { where: string }) => partOf(p.where) === part.number;
  const partOnly = (p: { where: string }) => here(p) && questionOf(p.where) === null;

  const noun = paper.skill === "writing" ? "Task" : "Part";

  return (
    <>
      <header className="appbar" ref={bar}>
        <Link href="/admin" title="Back to papers" className="btn ico">
          <Back />
        </Link>

        <nav className="crumb">
          <Link href="/admin" className="cl">
            Papers
          </Link>
          <span className="muted">/</span>
          <input
            className="ttl"
            defaultValue={paper.title}
            placeholder={`Untitled ${spec.name} ${section.name}`}
            readOnly={live}
            onBlur={(event) =>
              startSaving(async () => {
                const data = new FormData();
                data.set("id", paper.id);
                data.set("title", event.target.value);
                data.set("slug", paper.slug);
                data.set("summary", paper.summary);
                data.set("minutes", String(Math.round(paper.seconds / 60)));
                await updatePaper(data);
                router.refresh();
              })
            }
          />
        </nav>

        <span className="badge ed-hide">
          {spec.name} · {section.name}
        </span>
        <span className="sp" />

        <div className="progi">
          <span className="bar" aria-hidden>
            <i style={{ width: `${Math.min(100, (done / target) * 100)}%` }} />
          </span>
          <span>
            {done} / {target}
          </span>
        </div>
        <span className="saved">{saving ? "Saved" : ""}</span>

        <div className="seg">
          {[
            { on: false, label: "Edit" },
            { on: true, label: "Preview" },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              onClick={() => setPreview(option.on)}
              disabled={live && !option.on}
              title={
                live && !option.on
                  ? "Live papers can't be edited. Unpublish first."
                  : "Ctrl/⌘ E"
              }
              className={preview === option.on ? "on" : undefined}
            >
              {option.label}
            </button>
          ))}
        </div>
        {/* Not an inert sentence: a disabled Edit tab with an explanation
            beside it still leaves you hunting through a "..." menu for the
            way out, so the explanation is the way out. */}
        {live && (
          <button
            type="button"
            onClick={() => {
              setUnpublishFirst(true);
              setPop("meta");
            }}
            className="btn gh sm whitespace-nowrap"
            title="Unpublish this paper so it can be edited"
          >
            Live — unpublish to edit
          </button>
        )}

        <div className="pw">
          <button
            type="button"
            onClick={() => setPop(pop === "meta" ? null : "meta")}
            title="Paper settings"
            className="btn ico"
          >
            <More />
          </button>
          {meta.rendered && (
            <Settings
              reveal={meta.props}
              paper={paper}
              minutes={Math.round(section.seconds / 60)}
              live={live}
              inUse={paper.inUse}
              startConfirming={unpublishFirst}
              onClose={() => {
                setPop(null);
                setUnpublishFirst(false);
              }}
              onUnpublished={() => {
                setPop(null);
                setUnpublishFirst(false);
                setPreview(false);
                setToast("Unpublished — you can edit it again");
              }}
              onInUse={() => {
                setPop(null);
                setToast("Marked as In use");
              }}
            />
          )}
        </div>

        <div className="pw">
          {live ? (
            <span className="badge b-lv">
              <i aria-hidden />
              Live
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                setShowAll(true);
                setPop(pop === "pub" ? null : "pub");
              }}
              className="btn pri"
            >
              Publish
            </button>
          )}
          {pub.rendered && (
            <Publish
              reveal={pub.props}
              paperId={paper.id}
              errors={errors}
              warnings={warnings}
              onJump={(n) => {
                if (n) setIndex(n - 1);
                setPop(null);
              }}
              onClose={() => setPop(null)}
              onPublished={() => {
                setPop(null);
                setToast("Published");
              }}
            />
          )}
        </div>
      </header>

      <nav className="ptabs">
        {paper.parts.map((p, i) => {
          const count = p.groups.reduce((n, g) => n + g.questions.length, 0);
          const bad = seen && errors.some((e) => partOf(e.where) === p.number);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setIndex(i)}
              title={`Ctrl/⌘ ${i + 1}`}
              aria-current={i === index ? "true" : undefined}
              className={`ptab${i === index ? " on" : ""}`}
            >
              {noun} {p.number}
              {counted && <span className="ct">{count}</span>}
              {bad && <span className="dot" aria-label="has an error" />}
            </button>
          );
        })}
      </nav>

      {/* Clicking it lands outside `bar`, which is what closes the popover. */}
      {scrim.rendered && (
        <div className="pop-scrim ui-backdrop" data-state={scrim.props["data-state"]} />
      )}

      {preview ? (
        /*
         * The candidate's own components, rendered here rather than in an
         * iframe. The iframe nested a copy of this editor inside itself
         * every time someone used its back link, and a frame cannot share
         * the paper it is already holding. Nothing below saves or submits:
         * `preview` turns the exam machinery off, and the Writing and
         * Speaking handlers are deliberately empty.
         */
        <div className="prev">
          {paper.skill === "writing" ? (
            <WritingOnPaper paper={domain} onFinish={() => {}} />
          ) : paper.skill === "speaking" ? (
            <SpeakingCentre
              paper={domain}
              uploadPart={async () => {}}
              onFinish={() => {}}
            />
          ) : (
            <PaperRunner paper={domain} preview={{}} />
          )}
        </div>
      ) : paper.skill === "speaking" ? (
        <Speaking
          part={part}
          paperId={paper.id}
          index={index}
          total={paper.parts.length}
          stage={section.speakingParts?.[index]?.stage}
          onSavePart={savePart}
          onSaveParagraph={saveParagraph}
          onAddParagraph={() => run(addParagraph, {})}
          onAttachPicture={attachSpeakingImage}
          onDeleteParagraph={(id) => run(deleteParagraph, { id })}
          problem={seen ? errors.find(partOnly)?.message : undefined}
        />
      ) : paper.skill === "writing" ? (
        <Writing
          part={part}
          paperId={paper.id}
          section={section}
          onSavePart={savePart}
          onSaveParagraph={saveParagraph}
          onAttach={attachFile}
          problem={seen ? errors.find(partOnly)?.message : undefined}
        />
      ) : (
        <div className="two">
          <Passage
            part={part}
            paperId={paper.id}
            skill={paper.skill}
            section={section}
            isLast={index === paper.parts.length - 1}
            onSavePart={savePart}
            onSaveParagraph={saveParagraph}
            onAddParagraph={() => run(addParagraph, {})}
            onDeleteParagraph={(id) => run(deleteParagraph, { id })}
            onAttach={attachFile}
            problems={{
              audio: seen
                ? errors.find((p) => here(p) && /recording/i.test(p.message))
                    ?.message
                : undefined,
              text: seen
                ? errors.find(
                    (p) => partOnly(p) && !/recording/i.test(p.message),
                  )?.message
                : undefined,
            }}
          />

          <section className="side">
            <Field label="Part instruction">
              <input
                className="input"
                defaultValue={part.instruction}
                placeholder="e.g. Choose the correct letter, A, B, C or D."
                onBlur={(event) => savePart({ instruction: event.target.value })}
              />
            </Field>

            {part.options.length > 0 && (
              <div className="card qc">
                <div className="hd">
                  <h3>Lettered list</h3>
                  <span className="badge">
                    {part.options.filter((o) => o.text.trim()).length} options ·{" "}
                    {part.groups
                      .flatMap((g) => g.questions)
                      .filter((q) => q.kind === "MATCH").length}{" "}
                    questions
                  </span>
                </div>
                <div className="bd">
                  {part.options.map((option) => (
                    <div key={option.id} className="orow">
                      <span className="olet">{option.letter}</span>
                      <input
                        className="input"
                        defaultValue={option.text}
                        placeholder="Option text"
                        onBlur={(event) =>
                          run(saveOptions, {
                            optionId: option.id,
                            [`option-${option.id}`]: event.target.value,
                          })
                        }
                      />
                      <button
                        type="button"
                        onClick={() => run(deleteOption, { id: option.id })}
                        title="Remove option"
                        aria-label={`Remove option ${option.letter}`}
                        className="btn ico sm"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => run(addOption, {})}
                    className="btn out sm mt-1"
                  >
                    + Add option
                  </button>
                </div>
              </div>
            )}

            {part.groups.map((group) => {
              // An empty group has nothing to show and nothing to be named
              // after. It exists because a part is created with one; it
              // becomes a card the moment it holds a question.
              if (group.questions.length === 0) return null;

              // A group holds one kind, so its card is named by that kind.
              const kind = group.questions[0]?.kind;
              const numbers = group.questions.map((q) => q.number);
              return (
                <div key={group.id} className="card qc">
                  <div className="hd">
                    <h3>{kind ? (KIND_NAME[kind] ?? kind) : "Questions"}</h3>
                    {numbers.length > 0 && (
                      <span className="sm muted">
                        Question{numbers.length > 1 ? "s" : ""} {numbers[0]}
                        {numbers.length > 1 && `–${numbers[numbers.length - 1]}`}
                      </span>
                    )}
                    <span className="sp" />
                  </div>
                  <div className="bd">
                    <Field
                      label="Instructions"
                      hint="Printed above these questions, as on the paper."
                    >
                      <input
                        className="input"
                        defaultValue={group.instruction}
                        placeholder="e.g. Choose the correct heading for each paragraph."
                        onBlur={(event) =>
                          run(updateGroup, {
                            id: group.id,
                            instruction: event.target.value,
                          })
                        }
                      />
                    </Field>
                  </div>
                  {group.questions.map((q) => (
                    <Question
                      key={q.id}
                      q={q}
                      letters={letters}
                      tfLabels={tfLabels}
                      problems={paper.problems.filter(
                        (p) =>
                          questionOf(p.where) === q.number &&
                          (seen || p.level === "warning"),
                      )}
                      onSave={(changed) => run(patchQuestion, { id: q.id, ...changed })}
                      onDelete={() => run(deleteQuestion, { id: q.id })}
                      onEnter={() => run(addQuestion, { kind: q.kind })}
                    />
                  ))}
                </div>
              );
            })}

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="sm muted mr-1">Add question {done + 1}</span>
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

            {seen &&
              errors.filter(partOnly).map((problem, i) => (
                <div key={i} className="err">
                  {problem.message}
                </div>
              ))}
            {warnings.filter(partOnly).map((problem, i) => (
              <div key={i} className="err w">
                {problem.message}
              </div>
            ))}
          </section>
        </div>
      )}
      <Toast message={toast} />
    </>
  );
}

/* -------------------------------------------------------------- pops -- */

/** Slug and summary, in a popover rather than a screen of their own. */
function Settings({
  reveal,
  paper,
  minutes,
  live,
  inUse,
  startConfirming,
  onClose,
  onUnpublished,
  onInUse,
}: {
  reveal: Reveal;
  paper: Paper;
  minutes: number;
  live: boolean;
  inUse: boolean;
  startConfirming: boolean;
  onClose: () => void;
  onUnpublished: () => void;
  onInUse: () => void;
}) {
  const [confirming, setConfirming] = useState(startConfirming);
  const [busy, setBusy] = useState<null | "unpublish" | "inuse">(null);
  const [error, setError] = useState<string | null>(null);

  /** The two flags that are a single on-or-off and save as they are pressed. */
  const flag = async (action: (data: FormData) => Promise<void>, id: string, on: boolean) => {
    const body = new FormData();
    body.set("id", id);
    body.set("on", String(on));
    try {
      await action(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work.");
    }
  };

  const run = async (what: "unpublish" | "inuse") => {
    setBusy(what);
    setError(null);
    const body = new FormData();
    body.set("id", paper.id);
    try {
      if (what === "unpublish") {
        await unpublishPaper(body);
        onUnpublished();
      } else {
        await markPaperInUse(body);
        onInUse();
      }
    } catch (e) {
      if (e && typeof e === "object" && "digest" in e && String((e as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT")) throw e;
      setBusy(null);
      setError(e instanceof Error ? e.message : "That didn't work.");
    }
  };

  return (
    <div className="pop ui-pop" {...reveal}>
      <h4>Paper settings</h4>
      <div className="h-2.5" />
      <form action={updatePaper}>
        <input type="hidden" name="id" value={paper.id} />
        <input type="hidden" name="title" value={paper.title} />
        <input type="hidden" name="minutes" value={minutes} />

        <Field label="Mock name" hint='What a student sees: "Mock 1". The section is shown beside it.'>
          <input className="input" name="mockName" defaultValue={paper.mockName ?? ""} placeholder="Mock 1" />
        </Field>

        <Field label="Slug">
          <input
            className="input font-mono text-[13px]"
            name="slug"
            defaultValue={paper.slug}
            placeholder="practice-test-1-reading"
            disabled={live}
          />
        </Field>

        <Field label="Summary">
          <input
            className="input"
            name="summary"
            defaultValue={paper.summary}
            placeholder="Shown to candidates"
            disabled={live}
          />
        </Field>

        <Field label="Duration" hint="Set by the exam spec.">
          <input className="input" value={`${minutes} minutes`} disabled readOnly />
        </Field>

        {/* Both work on a draft: a sample has to be published to be
            offered, but a review happens before publishing, which is the
            whole reason to review. */}
        <Field
          label="Free sample"
          hint="Anyone can sit it, free, with no booking. Nothing is saved. One paper per section."
        >
          <Toggle
            on={paper.freeSample}
            disabled={!live}
            label={paper.freeSample ? "Offered as the free sample" : "Not the free sample"}
            onToggle={() => void flag(setFreeSample, paper.id, !paper.freeSample)}
          />
          {!live && <p className="sm muted mt-1">Publish it first — a sample has to be live to be offered.</p>}
        </Field>

        <Field label="For review" hint="Puts it in the teachers' review list. Drafts included.">
          <Toggle
            on={paper.forReview}
            label={paper.forReview ? "With the teachers" : "Not sent for review"}
            onToggle={() => void flag(setForReview, paper.id, !paper.forReview)}
          />
          <a href={`/admin/papers/${paper.id}/feedback`} className="sm mt-1 block underline-offset-2 hover:underline">
            Read what the teachers said →
          </a>
        </Field>

        <div className="ft">
          <button type="button" onClick={onClose} className="btn out sm">
            Cancel
          </button>
          <button type="submit" className="btn pri sm" disabled={live}>
            Save
          </button>
        </div>
      </form>

      {live && (
        <>
          <div className="sep" />
          {error && <p className="sm err mb-2">{error}</p>}

          {confirming ? (
            <div>
              <p className="sm">
                {inUse
                  ? "This paper is In use. Unpublishing takes it off /centre until you publish it again."
                  : "Candidates will no longer be able to take it. Scores already given stay as they are."}
              </p>
              <div className="ft">
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  disabled={busy !== null}
                  className="btn out sm"
                >
                  Keep it live
                </button>
                <button
                  type="button"
                  onClick={() => void run("unpublish")}
                  disabled={busy !== null}
                  className="btn pri sm"
                >
                  {busy === "unpublish" ? (
                    <>
                      <Spinner />
                      Unpublishing…
                    </>
                  ) : (
                    "Unpublish"
                  )}
                </button>
              </div>
            </div>
          ) : (
            <>
              {inUse ? (
                <p className="sm muted mb-1.5">
                  In use — new sittings of this section get this paper.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => void run("inuse")}
                  disabled={busy !== null}
                  className="btn gh sm w-full justify-start"
                >
                  {busy === "inuse" ? (
                    <>
                      <Spinner />
                      Marking…
                    </>
                  ) : (
                    "Mark as In use"
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="btn gh sm w-full justify-start"
              >
                Unpublish
              </button>
            </>
          )}
        </>
      )}

      {!live && (
        <>
          <div className="sep" />
          <form action={deletePaper}>
            <input type="hidden" name="id" value={paper.id} />
            <button type="submit" className="btn gh danger w-full justify-start">
              Delete draft
            </button>
          </form>
        </>
      )}
    </div>
  );
}

/**
 * Publishing, which either lists what is in the way or asks once.
 *
 * Each problem is a button that takes you to its part, because an error you
 * cannot find is not much better than no error message at all.
 */
type Reveal = ReturnType<typeof useReveal>["props"];

function Publish({
  reveal,
  paperId,
  errors,
  warnings,
  onJump,
  onClose,
  onPublished,
}: {
  reveal: Reveal;
  paperId: string;
  errors: { where: string; message: string }[];
  warnings: { where: string; message: string }[];
  onJump: (part: number | null) => void;
  onClose: () => void;
  onPublished: () => void;
}) {
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const publish = async () => {
    setPublishing(true);
    setError(null);
    const body = new FormData();
    body.set("id", paperId);
    body.set("publish", "true");
    try {
      await setPublished(body);
      // Only now does the box close. It used to be a plain form post, which
      // left it open over a paper that had already gone live.
      onPublished();
    } catch (e) {
      // A server action that redirects throws; that is a navigation, not a
      // failure, so it is passed on rather than shown as an error.
      if (e && typeof e === "object" && "digest" in e && String((e as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT")) {
        throw e;
      }
      setPublishing(false);
      setError(e instanceof Error ? e.message : "That didn't publish. Try again.");
    }
  };

  const list = (items: { where: string; message: string }[]) =>
    items.map((problem, i) => (
      <button
        key={i}
        type="button"
        onClick={() => onJump(partOf(problem.where))}
        className="issue"
      >
        <span className="badge">{problem.where}</span>
        <span>{problem.message}</span>
      </button>
    ));

  const notes = warnings.length > 0 && (
    <>
      <div className="sep" />
      <p className="sm muted mb-1">Warnings — won&rsquo;t block publishing</p>
      {list(warnings)}
    </>
  );

  if (errors.length > 0) {
    return (
      <div className="pop ui-pop w-[380px]" {...reveal}>
        <h4>
          {errors.length} issue{errors.length > 1 ? "s" : ""} to fix
        </h4>
        <p className="sm muted mb-2.5">
          Publishing is blocked until these are resolved.
        </p>
        {list(errors.slice(0, 10))}
        {notes}
      </div>
    );
  }

  return (
    <div className="pop ui-pop w-[360px]" {...reveal}>
      <h4>Publish this paper?</h4>
      <p className="sm muted">
        Candidates will be able to take it on the site.
      </p>
      {notes}
      {error && <p className="sm err mt-2">{error}</p>}
      <div className="ft">
        <button
          type="button"
          onClick={onClose}
          disabled={publishing}
          className="btn out sm"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={publish}
          disabled={publishing}
          className="btn pri sm"
        >
          {publishing ? (
            <>
              <Spinner />
              Publishing…
            </>
          ) : (
            "Publish"
          )}
        </button>
      </div>
    </div>
  );
}

const Spinner = () => (
  <svg
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    className="ui-spin"
    aria-hidden
  >
    <path d="M12 3a9 9 0 1 0 9 9" strokeLinecap="round" />
  </svg>
);

const Back = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <path d="m12 19-7-7 7-7M19 12H5" />
  </svg>
);

const More = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <circle cx="5" cy="12" r="1" />
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
  </svg>
);

/**
 * A single on-or-off that saves the moment it is pressed.
 *
 * No Save button, because there is nothing to compose: the state after
 * the press is the whole of what was meant. The label says what is true
 * now rather than what pressing would do, so a glance answers "is this
 * the sample?" without reading the button.
 */
function Toggle({
  on,
  label,
  disabled,
  onToggle,
}: {
  on: boolean;
  label: string;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={onToggle}
      className={`btn sm ${on ? "pri" : "out"}`}
    >
      {label}
    </button>
  );
}
