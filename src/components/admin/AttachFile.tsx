"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AudioLines, ImageIcon, Upload } from "lucide-react";
import { Button, Card, cn } from "@/components/admin/ui";

/**
 * Upload a file where it is used, rather than on a page of its own.
 *
 * A separate media library meant choosing between rows of hex ids with no way
 * to tell which recording was which. Here the file is picked, uploaded and
 * attached in one gesture, and what you see afterwards is what you called it.
 */
export function AttachFile({
  kind,
  partId,
  paperId,
  current,
  currentName,
  slot,
  onAttached,
}: {
  kind: "audio" | "image";
  partId: string;
  paperId: string;
  /** The stored id already attached, if any. */
  current: string | null;
  /** What that file was called when it was uploaded. */
  currentName: string | null;
  /**
   * Which picture slot this fills, for a speaking part that shows more
   * than one. Absent everywhere else, where a part has a single file and
   * the field name alone says which.
   */
  slot?: number;
  /** Server action that writes the id onto the part. */
  onAttached: (data: FormData) => Promise<void>;
}) {
  const router = useRouter();
  const pick = useRef<HTMLInputElement>(null);
  const [busy, startBusy] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept =
    kind === "audio" ? "audio/*,.mp3,.m4a,.ogg,.wav,.webm" : "image/*,.png,.jpg,.jpeg,.webp";
  const formats = kind === "audio" ? "MP3 or WAV" : "PNG or JPG";
  const [over, setOver] = useState(false);

  async function send(file: File) {
    setError(null);
    setUploading(true);
    try {
      const body = new FormData();
      body.set("file", file);
      const reply = await fetch("/api/admin/upload", { method: "POST", body });
      const result = (await reply.json()) as {
        id?: string;
        error?: string;
      };
      if (!reply.ok || !result.id) {
        setError(result.error ?? "The upload failed.");
        return;
      }
      const attach = new FormData();
      attach.set("partId", partId);
      attach.set("paperId", paperId);
      if (slot === undefined) attach.set("field", kind === "audio" ? "audioId" : "imageId");
      else attach.set("slot", String(slot));
      attach.set("value", result.id);
      startBusy(async () => {
        await onAttached(attach);
        router.refresh();
      });
    } catch {
      setError("The upload failed. Is the file very large?");
    } finally {
      setUploading(false);
    }
  }

  function clear() {
    const attach = new FormData();
    attach.set("partId", partId);
    attach.set("paperId", paperId);
    if (slot === undefined) attach.set("field", kind === "audio" ? "audioId" : "imageId");
    else attach.set("slot", String(slot));
    attach.set("value", "");
    startBusy(async () => {
      await onAttached(attach);
      router.refresh();
    });
  }

  const working = uploading || busy;

  return (
    <div>
      <input
        ref={pick}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared so choosing the same file twice still fires a change.
          event.target.value = "";
          if (file) void send(file);
        }}
      />

      {current ? (
        <Card className="p-3">
          <div className="flex items-center gap-2.5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-lg bg-zinc-50 text-zinc-500 ring-1 ring-inset ring-zinc-950/[0.06] [&_svg]:size-4"
              aria-hidden
            >
              {kind === "audio" ? <AudioLines /> : <ImageIcon />}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm text-zinc-900">{currentName ?? current}</span>
            <Button size="sm" onClick={() => pick.current?.click()} disabled={working}>
              Change
            </Button>
            <Button size="sm" variant="danger" onClick={clear} disabled={working}>
              Remove
            </Button>
          </div>

          <div className="mt-3">
            {kind === "audio" ? (
              <audio controls src={`/api/media/${current}`} className="w-full" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- a served file id
              <img
                src={`/api/media/${current}`}
                alt={currentName ?? "Attached image"}
                className="max-h-64 w-full rounded-lg object-contain ring-1 ring-inset ring-zinc-950/[0.06]"
              />
            )}
          </div>
        </Card>
      ) : (
        <button
          type="button"
          onClick={() => pick.current?.click()}
          disabled={working}
          onDragOver={(event) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            const file = event.dataTransfer.files?.[0];
            if (file) void send(file);
          }}
          className={cn(
            "flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed p-6 text-center text-[13px] text-zinc-500 transition-colors",
            "disabled:pointer-events-none disabled:opacity-60",
            over ? "border-blue-600 bg-blue-50/60" : "border-zinc-300 hover:border-blue-600 hover:bg-blue-50/40",
          )}
        >
          <span className="grid size-9 place-items-center rounded-full bg-zinc-100 text-zinc-700" aria-hidden>
            <Upload className="size-4" />
          </span>
          {working ? (
            <b className="font-medium text-zinc-900">Uploading…</b>
          ) : (
            <>
              <span>
                <b className="font-medium text-zinc-900">Click to upload</b> or drag and drop
              </span>
              <span className="text-xs">{formats}</span>
            </>
          )}
        </button>
      )}

      {error ? <p className="mt-2 text-[13px] text-red-600">{error}</p> : null}
    </div>
  );
}