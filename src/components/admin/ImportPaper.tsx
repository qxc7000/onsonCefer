"use client";

// Paste a paper in, in the text format docs/import-api.md describes.
//
// The API has accepted this text since the beginning, but only with a
// bearer token and a terminal. The person who writes the papers has
// neither, so here is the same thing with somewhere to paste.
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Card, PageHeader } from "@/components/admin/ui";
import type { ImportResult } from "@/lib/import/paper";

const STAGE: Record<string, string> = {
  parse: "The text could not be read",
  validate: "The paper does not meet the exam's shape",
  clash: "That slug is taken",
};

export function ImportPaper({ onImport }: { onImport: (text: string) => Promise<ImportResult> }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [ids, setIds] = useState<{ id: string; name: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  /** Straight to the same upload route the editor uses. */
  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setUploadError(null);
    try {
      for (const file of Array.from(files)) {
        const body = new FormData();
        body.set("file", file);
        const reply = await fetch("/api/admin/upload", { method: "POST", body });
        const got = (await reply.json()) as { id?: string; error?: string };
        if (!reply.ok || !got.id) {
          setUploadError(got.error ?? "The upload failed.");
          return;
        }
        setIds((all) => [...all, { id: got.id!, name: file.name }]);
      }
    } finally {
      setUploading(false);
    }
  };

  const send = async () => {
    setBusy(true);
    setResult(null);
    try {
      const r = await onImport(text);
      setResult(r);
      // Straight into the editor: an imported paper is a draft that
      // almost always wants one more look before it is published.
      if (r.ok) router.push(`/admin/papers/${r.id}`);
    } catch (e) {
      setResult({
        ok: false,
        stage: "parse",
        problems: [{ level: "error", where: "Paper", message: e instanceof Error ? e.message : "That didn't work." }],
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Import a paper" description="Paste the whole paper. It arrives as a draft.">
        <Link href="/admin/papers" className="text-[13px] font-medium text-zinc-500 hover:text-zinc-900">
          ← Papers
        </Link>
      </PageHeader>

      {/* Audio and pictures have to exist before the text that names
          them: a Speaking part with the wrong number of pictures is a
          validation error, so there is no importing one and fixing it
          after. This puts a file on disk and hands back the id to paste. */}
      <Card className="mb-4 p-4">
        <p className="text-sm font-medium text-zinc-900">Files first</p>
        <p className="mt-1 text-[13px] text-zinc-500">
          Upload any recordings or pictures the paper names, then paste the ids into AUDIO,
          IMAGE or IMAGES lines.
        </p>
        <input
          type="file"
          multiple
          accept="audio/*,image/*"
          onChange={(e) => void upload(e.target.files)}
          className="mt-3 block w-full text-sm text-zinc-600 file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-900 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-zinc-800"
        />
        {uploading && <p className="mt-2 text-[13px] text-zinc-500">Uploading…</p>}
        {uploadError && <p className="mt-2 text-[13px] text-red-700">{uploadError}</p>}
        {ids.length > 0 && (
          <ul className="mt-3 space-y-1">
            {ids.map((f) => (
              <li key={f.id} className="flex items-center gap-2 text-[13px]">
                <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[12px] text-zinc-800">{f.id}</code>
                <span className="truncate text-zinc-500">{f.name}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={22}
          spellCheck={false}
          placeholder={"TITLE Mock 1 — Reading\nSLUG mock-1-reading\nEXAM multilevel\nSKILL reading\nSUMMARY Five texts in one hour.\nMINUTES 60\n\n== PART 1\n…"}
          className="w-full rounded-lg bg-white px-3 py-2 font-mono text-[13px] leading-relaxed text-zinc-900 outline-none ring-1 ring-inset ring-zinc-950/10 focus:ring-2 focus:ring-blue-600"
        />
        <div className="mt-3 flex items-center gap-3">
          <Button onClick={() => void send()} disabled={busy || text.trim() === ""}>
            {busy ? "Importing…" : "Import"}
          </Button>
          <span className="text-[13px] text-zinc-500">
            {new Blob([text]).size.toLocaleString("en-US")} bytes
          </span>
        </div>
      </Card>

      {result && !result.ok && (
        <Card className="mt-4 p-4">
          <p className="text-sm font-semibold text-red-700">{STAGE[result.stage] ?? "It did not import"}</p>
          <ul className="mt-2 space-y-1.5 text-sm text-zinc-700">
            {result.problems.map((p, i) => (
              <li key={i}>
                <span className="font-mono text-[12px] text-zinc-400">{p.where}</span> {p.message}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
