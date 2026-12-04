import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaperRunner } from "@/components/PaperRunner";
import { getPaperForEdit } from "@/lib/db/admin";

export const metadata: Metadata = { title: "Preview — onsonCefer admin" };
export const dynamic = "force-dynamic";

/**
 * The draft as a candidate would see it.
 *
 * No admin shell around it on purpose: a preview with a sidebar beside it is
 * not a preview. The same PaperRunner the site uses draws this, so there is
 * no second layout to keep in step with the first.
 */
export default async function PreviewPage({
  params,
}: PageProps<"/admin/papers/[id]/preview">) {
  const { id } = await params;
  const found = await getPaperForEdit(id);
  if (!found) notFound();

  return (
    <div className="min-h-screen">
      <PaperRunner
        paper={found.domain}
        preview={{ backTo: `/admin/papers/${id}` }}
      />
    </div>
  );
}
