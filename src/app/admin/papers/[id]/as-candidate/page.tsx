import { notFound } from "next/navigation";
import { PaperRunner } from "@/components/PaperRunner";
import { SpeakingRunner } from "@/components/SpeakingRunner";
import { WritingRunner } from "@/components/WritingRunner";
import { getPaperForEdit } from "@/lib/db/admin";

export const dynamic = "force-dynamic";

/**
 * The draft as a candidate sees it, drawn by the very components the site
 * uses. It is framed inside the editor rather than being somewhere to
 * navigate to, so checking your work never loses your place.
 */
export default async function AsCandidate({
  params,
}: PageProps<"/admin/papers/[id]/as-candidate">) {
  const { id } = await params;
  const found = await getPaperForEdit(id);
  if (!found) notFound();

  const paper = found.domain;
  const back = `/admin/papers/${id}`;

  if (paper.skill === "writing") {
    return <WritingRunner paper={paper} />;
  }
  if (paper.skill === "speaking") {
    return <SpeakingRunner paper={paper} />;
  }
  return <PaperRunner paper={paper} preview={{ backTo: back }} />;
}
