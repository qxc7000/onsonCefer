import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, PageHeader } from "@/components/admin/ui";
import { getPaperForEdit } from "@/lib/db/admin";
import { serialiseReadingPaper } from "@/lib/exam/serialise";

export const metadata: Metadata = { title: "Paper as text — onsonCefer admin" };
export const dynamic = "force-dynamic";

/**
 * The paper written back out in the paste format. Copy it, edit it in any
 * editor, and paste it back through the import page — faster than clicking
 * through the per-question forms for a broad change.
 */
export default async function PaperTextPage({
  params,
}: PageProps<"/admin/papers/[id]/text">) {
  const { id } = await params;
  const found = await getPaperForEdit(id);
  if (!found) notFound();

  const text = serialiseReadingPaper(found.domain);

  return (
    <AdminShell current="/admin/papers">
      <main className="mx-auto w-full max-w-3xl px-6 py-10">
        <PageHeader
          back={
            <Link
              href={`/admin/papers/${id}`}
              className="text-[13px] font-medium text-muted hover:text-foreground"
            >
              ← {found.row.title}
            </Link>
          }
          eyebrow="Export"
          title="Paper as text"
        />

        <p className="mt-5 max-w-2xl text-[14px] leading-7 text-muted">
          Select all, copy, and edit wherever you like. To save the edited
          version, change the <code className="font-mono">SLUG</code> and paste
          it in through{" "}
          <Link href="/admin/import" className="font-medium text-link">
            Paste a paper
          </Link>{" "}
          — importing never overwrites an existing paper.
        </p>

        <Card className="mt-6">
          <textarea
            readOnly
            value={text}
            rows={28}
            spellCheck={false}
            className="w-full resize-y rounded-site bg-panel p-4 font-mono text-[12.5px] leading-6"
          />
        </Card>

        <p className="mt-3 text-[12.5px] text-muted">
          {text.split("\n").length} lines · {text.length} characters
        </p>
      </main>
    </AdminShell>
  );
}
