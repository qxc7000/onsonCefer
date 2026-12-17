"use client";

import { AttachFile } from "@/components/admin/AttachFile";
import { Editable } from "@/components/admin/Editable";
import type { Section } from "@/lib/exam/spec";
import { Field } from "./Field";
import type { Part } from "./types";

/* ------------------------------------------------------ the passage -- */

/**
 * Reading and Listening share a left pane: the text a candidate works from,
 * written in place so what you type is what they read. A Listening part puts
 * its recording above the notes, because that is the order of the exam.
 */
export function Passage({
  part,
  paperId,
  skill,
  section,
  isLast,
  onSavePart,
  onSaveParagraph,
  onAddParagraph,
  onDeleteParagraph,
  onAttach,
  problems,
}: {
  part: Part;
  paperId: string;
  skill: string;
  section: Section;
  isLast: boolean;
  onSavePart: (changed: Record<string, string>) => void;
  onSaveParagraph: (id: string, changed: { label?: string; text?: string }) => void;
  onAddParagraph: () => void;
  onDeleteParagraph: (id: string) => void;
  onAttach: (data: FormData) => Promise<void>;
  problems: { audio?: string; text?: string };
}) {
  const listening = skill === "listening";

  return (
    <section className="paper">
      {listening && (
        <Field
          label={`Part ${part.number} recording`}
          hint={
            <>
              {section.audioPlays === 1 ? "Plays once" : "Plays twice"} for
              candidates, with no pause or rewind.
              {isLast && section.transferSeconds > 0 && (
                <>
                  {" "}
                  Followed by {Math.round(section.transferSeconds / 60)} minutes
                  to transfer answers.
                </>
              )}
            </>
          }
        >
          <AttachFile
            kind="audio"
            partId={part.id}
            paperId={paperId}
            current={part.audioId}
            currentName={part.audioName}
            onAttached={onAttach}
          />
          {problems.audio && <div className="err">{problems.audio}</div>}
        </Field>
      )}

      {listening && (
        <Field
          label={`Part ${part.number} script`}
          hint="What is said, speaker by speaker. Staff and reviewing teachers only — never shown to a candidate, who is meant to listen. The recording is made from this."
        >
          <textarea
            className="input"
            rows={8}
            defaultValue={part.script ?? ""}
            placeholder={"MAN: Good morning. How can I help?\nWOMAN: I'd like to book a room."}
            onBlur={(event) => onSavePart({ script: event.target.value })}
          />
        </Field>
      )}

      <Editable
        value={part.title}
        placeholder={listening ? "Notes title" : "Passage title"}
        multiline={false}
        onSave={(title) => onSavePart({ title })}
        className="ptitle"
      />

      {part.paragraphs.map((paragraph, i) => (
        <div key={paragraph.id} className="para group">
          {!listening && (
            <Editable
              value={paragraph.label ?? ""}
              placeholder=""
              multiline={false}
              onSave={(label) => onSaveParagraph(paragraph.id, { label })}
              className="plab"
            />
          )}
          <Editable
            value={paragraph.text}
            placeholder={
              i === 0
                ? listening
                  ? "Type the notes as printed. Use {n} for gap n."
                  : "Type or paste the paragraph. Use {n} for gap n."
                : "Next paragraph"
            }
            onSave={(text) => onSaveParagraph(paragraph.id, { text })}
            className="ce"
          />
          <button
            type="button"
            onClick={() => onDeleteParagraph(paragraph.id)}
            title="Remove paragraph"
            aria-label="Remove paragraph"
            className="btn ico sm mt-1 opacity-0 group-hover:opacity-100"
          >
            ×
          </button>
        </div>
      ))}

      <button type="button" onClick={onAddParagraph} className="btn out sm mt-2">
        + Add paragraph
      </button>

      {problems.text && <div className="err">{problems.text}</div>}
    </section>
  );
}

/* ------------------------------------------------------------ writing -- */

/**
 * A writing task and the box the candidate fills. The box is shown and
 * disabled: it is theirs, but seeing it is how you judge whether the task
 * asks for the right amount.
 */
export function Writing({
  part,
  paperId,
  section,
  onSavePart,
  onSaveParagraph,
  onAttach,
  problem,
}: {
  part: Part;
  paperId: string;
  section: Section;
  onSavePart: (changed: Record<string, string>) => void;
  onSaveParagraph: (id: string, changed: { text?: string }) => void;
  onAttach: (data: FormData) => Promise<void>;
  problem?: string;
}) {
  const body = part.paragraphs[0];

  return (
    <div className="two">
      <section className="paper">
        <Field label="Instruction">
          <input
            className="input"
            defaultValue={part.instruction}
            placeholder="e.g. You should spend about 20 minutes on this task."
            onBlur={(event) => onSavePart({ instruction: event.target.value })}
          />
        </Field>

        <Field label="Task">
          <textarea
            className="textarea task"
            defaultValue={body?.text ?? ""}
            placeholder="The task as candidates will read it"
            onBlur={(event) =>
              body && onSaveParagraph(body.id, { text: event.target.value })
            }
          />
          {problem && <div className="err">{problem}</div>}
        </Field>

        <Field
          label="Image"
          hint="Optional — IELTS Task 1 describes a chart or diagram."
        >
          <AttachFile
            kind="image"
            partId={part.id}
            paperId={paperId}
            current={part.imageId}
            currentName={part.imageName}
            onAttached={onAttach}
          />
        </Field>
      </section>

      <section className="side">
        <Field
          label="Candidate answer area"
          hint={`Minimum ${part.wordTarget ?? "—"} words · ${Math.round(section.seconds / 60)} minutes for both tasks. Set by the exam spec.`}
        >
          <textarea
            className="textarea wbox"
            disabled
            placeholder="Candidates type their answer here"
          />
        </Field>
      </section>
    </div>
  );
}

/* ----------------------------------------------------------- speaking -- */

/**
 * One centred column, not two panes: a speaking part has nothing on the
 * right, because the candidate's answer is a recording rather than
 * something written beside the task.
 */
export function Speaking({
  part,
  paperId,
  index,
  total,
  stage,
  onSavePart,
  onSaveParagraph,
  onAddParagraph,
  onDeleteParagraph,
  onAttachPicture,
  problem,
}: {
  part: Part;
  paperId: string;
  index: number;
  /** How many parts this paper has — 3 for IELTS, 8 for multilevel. */
  total: number;
  /** The official stage this part belongs to, where the exam names one. */
  stage?: string;
  onSavePart: (changed: Record<string, string>) => void;
  onSaveParagraph: (id: string, changed: { text?: string }) => void;
  onAddParagraph: () => void;
  onDeleteParagraph: (id: string) => void;
  /** Writes one picture into one slot. FormData: partId, paperId, slot, value. */
  onAttachPicture: (data: FormData) => Promise<void>;
  problem?: string;
}) {
  // IELTS Part 2 is the cue card: one minute to prepare, then talk. The
  // multilevel exam has no cue card, and `stage` is only set for exams that
  // publish their stages, so this stays IELTS's alone.
  const cue = index === 1 && stage === undefined;
  const time = (seconds: number | null) =>
    seconds === null ? "—" : seconds >= 60 ? `${seconds / 60} min` : `${seconds} s`;

  return (
    <section className="speak">
      <div className="card">
        <div className="qc m-0">
          <div className="hd">
            <h3>
              {cue
                ? "Cue card"
                : stage
                  ? `Part ${part.number} · stage ${stage}`
                  : `Part ${part.number}`}
            </h3>
            <span className="sp" />
            <span className="sm muted">
              {part.prepSeconds ? `Prep ${time(part.prepSeconds)} · ` : ""}
              Speaking {time(part.speakSeconds)}
            </span>
          </div>

          <div className="bd">
            <Field label="Examiner instruction">
              <input
                className="input"
                defaultValue={part.instruction}
                placeholder={
                  cue
                    ? "e.g. You will have one minute to prepare."
                    : "e.g. Let's talk about your home town."
                }
                onBlur={(event) => onSavePart({ instruction: event.target.value })}
              />
            </Field>

            <Field label="Topic">
              <input
                className="input"
                defaultValue={part.title}
                placeholder={
                  cue
                    ? "e.g. Describe a place you like to visit"
                    : "e.g. Home town"
                }
                onBlur={(event) => onSavePart({ title: event.target.value })}
              />
            </Field>

            <Field label={cue ? "You should say" : "Questions"}>
              {part.paragraphs.map((paragraph, i) => (
                <div key={paragraph.id} className="prow">
                  <span className="pn">{cue ? "•" : `${i + 1}.`}</span>
                  <input
                    className="input"
                    defaultValue={paragraph.text}
                    placeholder={cue ? "Prompt" : "Question"}
                    onBlur={(event) =>
                      onSaveParagraph(paragraph.id, { text: event.target.value })
                    }
                  />
                  <button
                    type="button"
                    onClick={() => onDeleteParagraph(paragraph.id)}
                    title="Remove"
                    aria-label="Remove"
                    className="btn ico sm"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button type="button" onClick={onAddParagraph} className="btn gh sm">
                + Add {cue ? "prompt" : "question"}
              </button>
              {problem && <div className="err">{problem}</div>}
            </Field>

            {part.speakingImages.length > 0 && (
              <Field
                label={part.speakingImages.length === 1 ? "Picture" : "Pictures"}
                hint="Shown beside the question while they answer. The exam fixes how many this part shows."
              >
                <div className="pics">
                  {part.speakingImages.map((picture, slot) => (
                    <div key={slot} className="pic">
                      <span className="sm muted">
                        {part.speakingImages.length === 1 ? "Picture" : `Picture ${slot + 1}`}
                      </span>
                      <AttachFile
                        kind="image"
                        partId={part.id}
                        paperId={paperId}
                        current={picture.id}
                        currentName={picture.name}
                        slot={slot}
                        onAttached={onAttachPicture}
                      />
                    </div>
                  ))}
                </div>
              </Field>
            )}

            {/*
              The motion's two lists. One point per line, which is how the
              paper format writes them too, so what is typed here is what a
              round trip through the text format gives back.
            */}
            {(part.argumentFor.length > 0 || part.argumentAgainst.length > 0 || index === total - 1) && (
              <Field
                label="For and against"
                hint="Only for the part that argues a motion. One point per line. Leave both empty for every other part."
              >
                <div className="args">
                  <label className="arg">
                    <span className="sm muted">For</span>
                    <textarea
                      className="input"
                      rows={5}
                      defaultValue={part.argumentFor.join("\n")}
                      placeholder={"It saves money\nIt is faster"}
                      onBlur={(event) => onSavePart({ argumentFor: event.target.value })}
                    />
                  </label>
                  <label className="arg">
                    <span className="sm muted">Against</span>
                    <textarea
                      className="input"
                      rows={5}
                      defaultValue={part.argumentAgainst.join("\n")}
                      placeholder={"It costs more to start\nPeople need training"}
                      onBlur={(event) => onSavePart({ argumentAgainst: event.target.value })}
                    />
                  </label>
                </div>
              </Field>
            )}
          </div>
        </div>
      </div>

      <p className="hint">
        Candidates move through Parts 1 → {total} in order and can&rsquo;t go
        back. Times are set by the exam spec.
      </p>
    </section>
  );
}
