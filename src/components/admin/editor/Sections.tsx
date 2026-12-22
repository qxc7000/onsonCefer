"use client";

import { AttachFile } from "@/components/admin/AttachFile";
import { Editable } from "@/components/admin/Editable";
import type { Section } from "@/lib/exam/spec";
import { Plus, X } from "lucide-react";
import { Button, Card, Field, Input, Textarea } from "@/components/admin/ui";
import type { Part } from "./types";

/**
 * The two panes: the paper on the left, what the candidate does on the
 * right. One column on a narrow screen, where side by side is neither.
 */
export const twoPanes =
  "-mx-8 grid h-[calc(100vh-150px)] grid-cols-2 max-xl:h-auto max-xl:grid-cols-1 max-md:-mx-4";
const paperPane = "overflow-auto px-10 pb-20 pt-8 max-md:px-5";
const sidePane = "overflow-auto border-l border-zinc-950/[0.06] bg-zinc-50/70 px-6 pb-20 pt-6 max-xl:border-l-0 max-xl:border-t";

/** A problem with the paper, said where the field is. */
const errBox = "mt-2 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700 ring-1 ring-inset ring-red-600/15";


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
    <section className={paperPane}>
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
          {problems.audio && <p className={errBox}>{problems.audio}</p>}
        </Field>
      )}

      {listening && (
        <Field
          label={`Part ${part.number} script`}
          hint="What is said, speaker by speaker. Staff and reviewing teachers only — never shown to a candidate, who is meant to listen. The recording is made from this."
        >
          <Textarea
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
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={() => onDeleteParagraph(paragraph.id)}
            title="Remove paragraph"
            aria-label="Remove paragraph"
            className="mt-1 opacity-0 group-hover:opacity-100"
          >
            <X />
          </Button>
        </div>
      ))}

      <Button size="sm" onClick={onAddParagraph} className="mt-2">
        <Plus />
        Add paragraph
      </Button>

      {problems.text && <p className={errBox}>{problems.text}</p>}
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
    <div className={twoPanes}>
      <section className={paperPane}>
        <Field label="Instruction">
          <Input
            defaultValue={part.instruction}
            placeholder="e.g. You should spend about 20 minutes on this task."
            onBlur={(event) => onSavePart({ instruction: event.target.value })}
          />
        </Field>

        <Field label="Task">
          <Textarea
            className="min-h-[220px] w-full font-[family-name:var(--font-exam)] text-base leading-relaxed"
            defaultValue={body?.text ?? ""}
            placeholder="The task as candidates will read it"
            onBlur={(event) =>
              body && onSaveParagraph(body.id, { text: event.target.value })
            }
          />
          {problem && <p className={errBox}>{problem}</p>}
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

      <section className={sidePane}>
        <Field
          label="Candidate answer area"
          hint={`Minimum ${part.wordTarget ?? "—"} words · ${Math.round(section.seconds / 60)} minutes for both tasks. Set by the exam spec.`}
        >
          <Textarea className="min-h-[260px] w-full" disabled placeholder="Candidates type their answer here" />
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
    <section className="mx-auto w-full max-w-2xl px-6 py-8">
      <Card>
        <div className="flex items-center gap-2 border-b border-zinc-950/[0.06] px-4 py-2.5">
          <h3 className="text-[13px] font-semibold text-zinc-950">
            {cue
              ? "Cue card"
              : stage
                ? `Part ${part.number} · stage ${stage}`
                : `Part ${part.number}`}
          </h3>
          <span className="flex-1" />
          <span className="text-[13px] text-zinc-500">
            {part.prepSeconds ? `Prep ${time(part.prepSeconds)} · ` : ""}
            Speaking {time(part.speakSeconds)}
          </span>
        </div>

        <div className="p-4">
            <Field label="Examiner instruction">
              <Input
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
              <Input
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
                <div key={paragraph.id} className="mb-1.5 flex items-center gap-2">
                  <span className="w-5 shrink-0 text-center text-[13px] text-zinc-500">{cue ? "•" : `${i + 1}.`}</span>
                  <Input
                    defaultValue={paragraph.text}
                    placeholder={cue ? "Prompt" : "Question"}
                    onBlur={(event) =>
                      onSaveParagraph(paragraph.id, { text: event.target.value })
                    }
                  />
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => onDeleteParagraph(paragraph.id)}
                    title="Remove"
                    aria-label="Remove"
                  >
                    <X />
                  </Button>
                </div>
              ))}
              <Button size="sm" variant="ghost" onClick={onAddParagraph}>
                <Plus />
                Add {cue ? "prompt" : "question"}
              </Button>
              {problem && <p className={errBox}>{problem}</p>}
            </Field>

            {part.speakingImages.length > 0 && (
              <Field
                label={part.speakingImages.length === 1 ? "Picture" : "Pictures"}
                hint="Shown beside the question while they answer. The exam fixes how many this part shows."
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  {part.speakingImages.map((picture, slot) => (
                    <div key={slot} className="space-y-1.5">
                      <span className="block text-[13px] text-zinc-500">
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
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="block text-[13px] text-zinc-500">For</span>
                    <Textarea
                      rows={5}
                      defaultValue={part.argumentFor.join("\n")}
                      placeholder={"It saves money\nIt is faster"}
                      onBlur={(event) => onSavePart({ argumentFor: event.target.value })}
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="block text-[13px] text-zinc-500">Against</span>
                    <Textarea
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
      </Card>

      <p className="mt-3 text-[13px] text-zinc-500">
        Candidates move through Parts 1 → {total} in order and can&rsquo;t go back. Times are set by the
        exam spec.
      </p>
    </section>
  );
}
