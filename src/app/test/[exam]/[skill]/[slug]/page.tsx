import { notFound } from "next/navigation";
import { PaperRunner } from "@/components/PaperRunner";
import { SpeakingRunner } from "@/components/SpeakingRunner";
import { WritingRunner } from "@/components/WritingRunner";
import { getPaper } from "@/lib/db/papers";
import { isExamId, isSkillId } from "@/lib/exam/spec";

/**
 * Sits one paper. Which runner it hands to depends on the section: Reading and
 * Listening are answered and marked in the browser, Writing and Speaking are
 * produced and sent to the server.
 *
 * Papers come from the database and are edited in the admin panel, so this
 * route is rendered per request — a published edit should appear without a
 * rebuild.
 */
export const dynamic = "force-dynamic";

export default async function PaperPage({
  params,
}: PageProps<"/test/[exam]/[skill]/[slug]">) {
  const { exam, skill, slug } = await params;
  if (!isExamId(exam) || !isSkillId(skill)) notFound();

  // Scoped to both, so an IELTS slug cannot be opened under /multilevel and a
  // Reading paper cannot be opened as Listening.
  const paper = await getPaper(exam, skill, slug);
  if (!paper) notFound();

  switch (skill) {
    case "writing":
      return <WritingRunner paper={paper} />;
    case "reading":
    case "listening":
      return <PaperRunner paper={paper} />;
    case "speaking":
      return <SpeakingRunner paper={paper} />;
  }
}
