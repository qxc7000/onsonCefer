import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";
import { MediaList, type MediaRow } from "@/components/admin/MediaList";
import { MediaUploader } from "@/components/admin/MediaUploader";
import { Card, PageHeader, Section } from "@/components/admin/ui";
import { prisma } from "@/lib/db/client";
import { listMedia } from "@/lib/media";

export const metadata: Metadata = {
  title: "Audio and images — onsonCefer admin",
};
export const dynamic = "force-dynamic";

export default async function MediaPage() {
  const [files, parts] = await Promise.all([
    listMedia(),
    prisma.part.findMany({
      where: { OR: [{ audioId: { not: null } }, { imageId: { not: null } }] },
      select: {
        number: true,
        audioId: true,
        imageId: true,
        paper: { select: { title: true } },
      },
    }),
  ]);

  /** File id to the part using it, so a file in use cannot be deleted. */
  const users = new Map<string, string>();
  for (const part of parts) {
    const where = `${part.paper.title} · Part ${part.number}`;
    if (part.audioId) users.set(part.audioId, where);
    if (part.imageId) users.set(part.imageId, where);
  }

  const rows: MediaRow[] = files.map((file) => ({
    id: file.id,
    type: file.type,
    bytes: file.bytes,
    uploadedAt: file.uploadedAt.toISOString(),
    usedBy: users.get(file.id) ?? null,
  }));

  const audio = rows.filter((r) => r.type.startsWith("audio/"));
  const images = rows.filter((r) => r.type.startsWith("image/"));

  return (
    <AdminShell current="/admin/media">
      <main className="mx-auto w-full max-w-3xl px-6 py-10">
        <PageHeader eyebrow="Content" title="Audio and images" />

        <p className="mt-5 max-w-2xl text-[14px] leading-7 text-muted">
          Upload a file here, then paste its id into the paper&rsquo;s{" "}
          <code className="font-mono text-[13px]">AUDIO</code> line (a Listening
          recording) or{" "}
          <code className="font-mono text-[13px]">IMAGE</code> line (a chart a
          Writing task refers to). Files are kept on disk, not in the database,
          and the id is all a paper stores.
        </p>

        <Card tone="quiet" className="mt-6 p-4">
          <MediaUploader />
        </Card>

        <Section
          title="Recordings"
          count={audio.length === 0 ? undefined : String(audio.length)}
          hint="One per Listening part."
        >
          <MediaList files={audio} />
        </Section>

        <Section
          title="Images"
          count={images.length === 0 ? undefined : String(images.length)}
          hint="Charts and diagrams a Writing task refers to."
        >
          <MediaList files={images} />
        </Section>
      </main>
    </AdminShell>
  );
}
