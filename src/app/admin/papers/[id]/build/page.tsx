import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ReadingBuilder } from "@/components/admin/ReadingBuilder";
import { getPaperForEdit } from "@/lib/db/admin";

export const metadata: Metadata = { title: "Build — onsonCefer admin" };
export const dynamic = "force-dynamic";

/**
 * Reading, built on the page it will be sat on.
 *
 * Reading only for now. The other three sections still use the forms: the
 * question machinery here is Reading's, and pretending it fits Writing or
 * Speaking would be worse than sending them somewhere honest.
 */
export default async function BuildPage({
  params,
}: PageProps<"/admin/papers/[id]/build">) {
  const { id } = await params;
  const found = await getPaperForEdit(id);
  if (!found) notFound();
  if (found.domain.skill !== "reading") redirect(`/admin/papers/${id}`);

  return (
    <ReadingBuilder
      paperId={id}
      title={found.row.title || "Untitled paper"}
      exam={found.domain.exam}
      parts={found.row.parts.map((part) => ({
        id: part.id,
        number: part.number,
        title: part.title,
        instruction: part.instruction,
        intro: part.intro,
        optionsTitle: part.optionsTitle,
        layout: part.layout,
        paragraphs: part.paragraphs.map((p) => ({
          id: p.id,
          label: p.label,
          text: p.text,
        })),
        options: part.options.map((o) => ({
          id: o.id,
          letter: o.letter,
          text: o.text,
        })),
        groups: part.groups.map((group) => ({
          id: group.id,
          instruction: group.instruction,
          questions: group.questions.map((q) => ({
            id: q.id,
            number: q.number,
            kind: q.kind,
            prompt: q.prompt,
            choices: q.choices,
            answerIndex: q.answerIndex,
            answerTf: q.answerTf,
            label: q.label,
            answerLetter: q.answerLetter,
            sentence: q.sentence,
            accepted: q.accepted,
            maxWords: q.maxWords,
          })),
        })),
      }))}
    />
  );
}
