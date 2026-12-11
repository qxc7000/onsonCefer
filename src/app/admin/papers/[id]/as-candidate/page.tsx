import { notFound } from "next/navigation";
import { PaperRunner } from "@/components/PaperRunner";
import { SpeakingPreview, WritingPreview } from "./PreviewClient";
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
  // A live paper opens locked, so "Back to editing" would be a promise the
  // next screen does not keep.
  const backLabel = found.row.published ? "Back to paper" : "Back to editing";

  if (paper.skill === "writing") {
    // The same screen a candidate meets, with nothing behind the button.
    return <WritingPreview paper={paper} />;
  }
  if (paper.skill === "speaking") {
    return <SpeakingPreview paper={paper} />;
  }
  return <PaperRunner paper={paper} preview={{ backTo: back, backLabel }} />;
}
