import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  Card,
  CardActions,
  Field,
  PageHeader,
  Section,
  danger,
  input,
  primary,
  secondary,
} from "@/components/admin/ui";
import {
  addGroup,
  addOption,
  addParagraph,
  addQuestion,
  deleteOption,
  deleteParagraph,
  deleteQuestion,
  saveOptions,
  saveParagraphs,
  updateGroup,
  updatePart,
  updateQuestion,
} from "@/lib/admin/actions";
import { PartSkillFields } from "@/components/admin/PartSkillFields";
import { getPartForEdit } from "@/lib/db/admin";
import { nameOf } from "@/lib/media";

export const metadata: Metadata = { title: "Edit part — onsonCefer admin" };
export const dynamic = "force-dynamic";

const KIND_LABEL = {
  CHOICE: "Multiple choice",
  TRUE_FALSE: "True / False / No Information",
  MATCH: "Matching",
  GAP: "Gap fill",
} as const;

export default async function EditPartPage({
  params,
}: PageProps<"/admin/papers/[id]/parts/[partId]">) {
  const { id, partId } = await params;
  const part = await getPartForEdit(partId);
  if (!part || part.paperId !== id) notFound();

  // What the attached files were called, so the panel shows a name rather
  // than the hex the bytes are stored under.
  const [audioName, imageName] = await Promise.all([
    part.audioId ? nameOf(part.audioId) : null,
    part.imageId ? nameOf(part.imageId) : null,
  ]);

  const ids = (
    <>
      <input type="hidden" name="paperId" value={id} />
      <input type="hidden" name="partId" value={partId} />
    </>
  );

  const questionCount = part.groups.reduce(
    (n, g) => n + g.questions.length,
    0,
  );

  return (
    <AdminShell current="/admin/papers">
      <main className="mx-auto w-full max-w-3xl px-6 py-10">
        <PageHeader
          back={
            <Link
              href={`/admin/papers/${id}`}
              className="text-[13px] font-medium text-muted hover:text-foreground"
            >
              ← {part.paper.title}
            </Link>
          }
          eyebrow={`Part ${part.number} of the paper`}
          title={part.title || "Untitled part"}
        />

        {/* ------------------------------------------------ part settings -- */}
        <Section title="Setup">
          <Card>
            <form action={updatePart}>
              <input type="hidden" name="id" value={part.id} />
              <input type="hidden" name="paperId" value={id} />

              <div className="space-y-4 p-5">
                <Field label="Instruction">
                  <textarea
                    name="instruction"
                    rows={3}
                    defaultValue={part.instruction}
                    className={input}
                  />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Passage title">
                    <input
                      name="title"
                      defaultValue={part.title}
                      className={input}
                    />
                  </Field>
                  {part.paper.skill === "READING" && (
                    <Field label="Layout">
                      <select
                        name="layout"
                        defaultValue={part.layout}
                        className={input}
                      >
                        <option value="PASSAGE">One continuous passage</option>
                        <option value="TEXTS">Separate boxed texts</option>
                      </select>
                    </Field>
                  )}
                  <Field label="Lead-in" hint="Optional, printed above the text">
                    <input
                      name="intro"
                      defaultValue={part.intro ?? ""}
                      className={input}
                    />
                  </Field>
                  {(part.paper.skill === "READING" ||
                    part.paper.skill === "LISTENING") && (
                    <Field
                      label="List heading"
                      hint="Optional, e.g. List of headings:"
                    >
                      <input
                        name="optionsTitle"
                        defaultValue={part.optionsTitle ?? ""}
                        className={input}
                      />
                    </Field>
                  )}
                </div>

                <PartSkillFields
                  skill={part.paper.skill}
                  part={part}
                  partId={part.id}
                  paperId={part.paperId}
                  audioName={audioName}
                  imageName={imageName}
                />
              </div>

              <CardActions>
                <span className="text-[12.5px] text-muted">
                  Part {part.number}
                </span>
                <button type="submit" className={primary}>
                  Save setup
                </button>
              </CardActions>
            </form>
          </Card>
        </Section>

        {/* -------------------------------------------------- paragraphs -- */}
        <Section
          title="Passage"
          count={`${part.paragraphs.length} paragraphs`}
          hint="Write {3} inside the text to put gap 3 there, for parts where the gaps sit in the passage itself."
          action={
            <form action={addParagraph}>
              {ids}
              <button type="submit" className={secondary}>
                Add paragraph
              </button>
            </form>
          }
        >
          {part.paragraphs.length === 0 ? (
            <Card tone="quiet">
              <p className="p-6 text-center text-[13.5px] text-muted">
                No paragraphs yet.
              </p>
            </Card>
          ) : (
            <Card>
              <form action={saveParagraphs}>
                {ids}
                <div className="divide-y divide-line">
                  {part.paragraphs.map((paragraph, index) => (
                    <div key={paragraph.id} className="p-5">
                      <input
                        type="hidden"
                        name="paragraphId"
                        value={paragraph.id}
                      />
                      <div className="flex items-center gap-3">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-tint text-[11.5px] font-semibold text-muted">
                          {index + 1}
                        </span>
                        <input
                          name={`label-${paragraph.id}`}
                          defaultValue={paragraph.label ?? ""}
                          placeholder="label — IV, or 11"
                          className="w-40 rounded-md border border-field bg-panel px-2.5 py-1 text-[13px]"
                        />
                      </div>
                      <textarea
                        name={`text-${paragraph.id}`}
                        rows={5}
                        defaultValue={paragraph.text}
                        className={input}
                      />
                    </div>
                  ))}
                </div>
                <CardActions>
                  <span className="text-[12.5px] text-muted">
                    Saves every paragraph at once
                  </span>
                  <button type="submit" className={primary}>
                    Save passage
                  </button>
                </CardActions>
              </form>
            </Card>
          )}

          {part.paragraphs.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {part.paragraphs.map((paragraph, index) => (
                <form action={deleteParagraph} key={paragraph.id}>
                  <input type="hidden" name="id" value={paragraph.id} />
                  {ids}
                  <button type="submit" className={danger}>
                    Delete {index + 1}
                  </button>
                </form>
              ))}
            </div>
          )}
        </Section>

        {/* ----------------------------------------------- lettered list -- */}
        <Section
          title="Lettered list"
          count={`${part.options.length}`}
          hint="Only for matching parts. Always supply more options than questions — the real paper leaves spares."
          action={
            <form action={addOption}>
              {ids}
              <button type="submit" className={secondary}>
                Add option
              </button>
            </form>
          }
        >
          {part.options.length === 0 ? (
            <Card tone="quiet">
              <p className="p-6 text-center text-[13.5px] text-muted">
                Not a matching part.
              </p>
            </Card>
          ) : (
            <Card>
              <form action={saveOptions}>
                {ids}
                <div className="divide-y divide-line">
                  {part.options.map((option) => (
                    <div
                      key={option.id}
                      className="flex items-center gap-3 px-5 py-3"
                    >
                      <input type="hidden" name="optionId" value={option.id} />
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tint text-[13px] font-semibold">
                        {option.letter}
                      </span>
                      <input
                        name={`option-${option.id}`}
                        defaultValue={option.text}
                        className="flex-1 rounded-md border border-field bg-panel px-3 py-1.5 text-[14px]"
                      />
                      <span className="shrink-0" />
                    </div>
                  ))}
                </div>
                <CardActions>
                  <span className="text-[12.5px] text-muted">
                    Saves the whole list at once
                  </span>
                  <button type="submit" className={primary}>
                    Save list
                  </button>
                </CardActions>
              </form>
            </Card>
          )}

          {part.options.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {part.options.map((option) => (
                <form action={deleteOption} key={option.id}>
                  <input type="hidden" name="id" value={option.id} />
                  {ids}
                  <button type="submit" className={danger}>
                    Delete {option.letter}
                  </button>
                </form>
              ))}
            </div>
          )}
        </Section>

        {/* ---------------------------------------------------- questions -- */}
        <Section
          title="Questions"
          count={`${questionCount}`}
          action={
            <form action={addGroup}>
              {ids}
              <button type="submit" className={secondary}>
                Add instruction group
              </button>
            </form>
          }
        >
          <div className="space-y-8">
            {part.groups.map((group) => (
              <div key={group.id}>
                <Card tone="quiet">
                  <form action={updateGroup} className="flex items-end gap-3 p-4">
                    <input type="hidden" name="id" value={group.id} />
                    {ids}
                    <Field label="Instruction for this group" className="flex-1">
                      <input
                        name="instruction"
                        defaultValue={group.instruction}
                        placeholder="For questions 21-24, choose the correct answer A, B, C, or D."
                        className={input}
                      />
                    </Field>
                    <button type="submit" className={primary}>
                      Save
                    </button>
                  </form>
                </Card>

                <div className="mt-3 space-y-3">
                  {group.questions.map((question) => (
                    <Card key={question.id}>
                      <form action={updateQuestion}>
                        <input type="hidden" name="id" value={question.id} />
                        <input type="hidden" name="kind" value={question.kind} />
                        {ids}

                        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
                          <input
                            name="number"
                            type="number"
                            min={1}
                            defaultValue={question.number}
                            aria-label="Question number"
                            className="w-16 rounded-md border border-field bg-panel px-2 py-1 text-center text-[15px] font-semibold"
                          />
                          <span className="rounded-full bg-tint px-2.5 py-1 text-[11.5px] font-semibold tracking-[0.04em] uppercase">
                            {KIND_LABEL[question.kind]}
                          </span>
                        </div>

                        <div className="space-y-4 p-5">
                          {(question.kind === "CHOICE" ||
                            question.kind === "TRUE_FALSE") && (
                            <Field
                              label={
                                question.kind === "CHOICE"
                                  ? "Question"
                                  : "Statement"
                              }
                            >
                              <textarea
                                name="prompt"
                                rows={2}
                                defaultValue={question.prompt ?? ""}
                                className={input}
                              />
                            </Field>
                          )}

                          {question.kind === "CHOICE" && (
                            <div>
                              <span className="text-[12px] font-semibold tracking-[0.04em] text-muted uppercase">
                                Options — select the correct one
                              </span>
                              <div className="mt-2 space-y-1.5">
                                {[0, 1, 2, 3].map((i) => (
                                  <label
                                    key={i}
                                    className="flex items-center gap-2.5"
                                  >
                                    <input
                                      type="radio"
                                      name="answerIndex"
                                      value={i}
                                      defaultChecked={
                                        question.answerIndex === i
                                      }
                                    />
                                    <span className="w-4 text-[13px] font-semibold">
                                      {"ABCD"[i]}
                                    </span>
                                    <input
                                      name={`choice${i}`}
                                      defaultValue={question.choices[i] ?? ""}
                                      className="flex-1 rounded-md border border-field bg-panel px-3 py-1.5 text-[14px]"
                                    />
                                  </label>
                                ))}
                              </div>
                            </div>
                          )}

                          {question.kind === "TRUE_FALSE" && (
                            <Field label="Correct answer">
                              <select
                                name="answerTf"
                                defaultValue={question.answerTf ?? "TRUE_"}
                                className={input}
                              >
                                <option value="TRUE_">True</option>
                                <option value="FALSE_">False</option>
                                <option value="NO_INFO">No Information</option>
                              </select>
                            </Field>
                          )}

                          {question.kind === "MATCH" && (
                            <div className="grid gap-4 sm:grid-cols-2">
                              <Field
                                label="Matched item"
                                hint="Paragraph IV, or Text 11"
                              >
                                <input
                                  name="label"
                                  defaultValue={question.label ?? ""}
                                  className={input}
                                />
                              </Field>
                              <Field label="Correct option">
                                <select
                                  name="answerLetter"
                                  defaultValue={question.answerLetter ?? ""}
                                  className={input}
                                >
                                  <option value="">— choose —</option>
                                  {part.options.map((option) => (
                                    <option
                                      key={option.id}
                                      value={option.letter}
                                    >
                                      {option.letter}) {option.text.slice(0, 48)}
                                    </option>
                                  ))}
                                </select>
                              </Field>
                            </div>
                          )}

                          {question.kind === "GAP" && (
                            <div className="space-y-4">
                              <Field
                                label="Sentence"
                                hint={`Leave empty if the gap is inside the passage. Use {${question.number}} to mark it.`}
                              >
                                <input
                                  name="sentence"
                                  defaultValue={question.sentence ?? ""}
                                  className={input}
                                />
                              </Field>
                              <Field
                                label="Accepted answers"
                                hint="Separate alternatives with / — seven / 7"
                              >
                                <input
                                  name="accepted"
                                  defaultValue={question.accepted.join(" / ")}
                                  className={input}
                                />
                              </Field>
                            </div>
                          )}
                        </div>

                        <CardActions>
                          <span className="text-[12.5px] text-muted">
                            Question {question.number}
                          </span>
                          <button type="submit" className={primary}>
                            Save
                          </button>
                        </CardActions>
                      </form>

                      <div className="border-t border-line px-4 py-2">
                        <form action={deleteQuestion}>
                          <input type="hidden" name="id" value={question.id} />
                          {ids}
                          <button type="submit" className={danger}>
                            Delete question
                          </button>
                        </form>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <Card tone="quiet" className="mt-6">
            <div className="flex flex-wrap items-center gap-2 p-4">
              <span className="mr-1 text-[12px] font-semibold tracking-[0.04em] text-muted uppercase">
                Add question
              </span>
              {(
                [
                  ["CHOICE", "Multiple choice"],
                  ["TRUE_FALSE", "True / False / NI"],
                  ["MATCH", "Matching"],
                  ["GAP", "Gap fill"],
                ] as const
              ).map(([kind, caption]) => (
                <form action={addQuestion} key={kind}>
                  {ids}
                  <input type="hidden" name="kind" value={kind} />
                  <button type="submit" className={secondary}>
                    {caption}
                  </button>
                </form>
              ))}
            </div>
          </Card>
        </Section>
      </main>
    </AdminShell>
  );
}
