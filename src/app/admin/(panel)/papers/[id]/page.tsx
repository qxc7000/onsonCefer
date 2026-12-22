import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Editor } from "@/components/admin/editor/Editor";
import { getPaperForEdit } from "@/lib/db/admin";
import { nameOf } from "@/lib/media";
import { MULTILEVEL, IELTS_ACADEMIC, shapeOf } from "@/lib/exam/spec";
import type { ReadingPaper } from "@/lib/exam/types";

/**
 * How many pictures this part shows, per the exam.
 *
 * Slots rather than a free list: the exam fixes the count, so the editor
 * shows exactly that many boxes and each is filled or empty. Zero for
 * every section but Speaking.
 */
function pictureSlots(paper: ReadingPaper, partNumber: number): number {
  if (paper.skill !== "speaking") return 0;
  const spec = paper.exam === "multilevel" ? MULTILEVEL : IELTS_ACADEMIC;
  const parts = shapeOf(spec, "speaking").speakingParts ?? [];
  return parts.find((p) => p.part === partNumber)?.images ?? 0;
}

export const metadata: Metadata = { title: "Editing — CeferMock" };
export const dynamic = "force-dynamic";

/**
 * The only page a paper has.
 *
 * Content, files, settings, the validator's verdict, preview and publishing
 * all happen here. A paper that needs two screens needs the second one
 * finding, and finding it is the work nobody should be doing.
 */
export default async function PaperPage({
  params,
}: PageProps<"/admin/papers/[id]">) {
  const { id } = await params;
  const found = await getPaperForEdit(id);
  if (!found) notFound();

  const { row, domain, problems } = found;

  // A file's real name, so a recording reads as what it was called.
  const names = await Promise.all(
    row.parts.map(async (part) => ({
      audioName: part.audioId ? await nameOf(part.audioId) : null,
      imageName: part.imageId ? await nameOf(part.imageId) : null,
      speakingImageNames: await Promise.all(
        part.speakingImageIds.map((id) => (id ? nameOf(id) : Promise.resolve(null))),
      ),
    })),
  );

  return (
    <Editor
      domain={domain}
      paper={{
        id: row.id,
        title: row.title,
        mockName: row.mockName,
        slug: row.slug,
        summary: row.summary,
        seconds: row.seconds,
        published: row.published,
        inUse: row.inUse,
        freeSample: row.freeSample,
        forReview: row.forReview,
        exam: domain.exam,
        skill: domain.skill,
        problems,
        parts: row.parts.map((part, i) => ({
          id: part.id,
          number: part.number,
          title: part.title,
          instruction: part.instruction,
          intro: part.intro,
          optionsTitle: part.optionsTitle,
          audioId: part.audioId,
          audioName: names[i].audioName,
          audioSeconds: part.audioSeconds,
          wordTarget: part.wordTarget,
          imageId: part.imageId,
          imageName: names[i].imageName,
          prepSeconds: part.prepSeconds,
          speakSeconds: part.speakSeconds,
          // One entry per slot the exam gives this part, whether or not a
          // picture has been put in it yet.
          speakingImages: Array.from(
            { length: Math.max(pictureSlots(domain, part.number), part.speakingImageIds.length) },
            (_, slot) => ({
              id: part.speakingImageIds[slot] || null,
              name: names[i].speakingImageNames[slot] ?? null,
            }),
          ),
          argumentFor: part.argumentFor,
          argumentAgainst: part.argumentAgainst,
          script: part.script,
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
              tfVariant: q.tfVariant,
              label: q.label,
              answerLetter: q.answerLetter,
              sentence: q.sentence,
              accepted: q.accepted,
              maxWords: q.maxWords,
            })),
          })),
        })),
      }}
    />
  );
}
