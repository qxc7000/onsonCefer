"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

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
  onAttached,
}: {
  kind: "audio" | "image";
  partId: string;
  paperId: string;
  /** The stored id already attached, if any. */
  current: string | null;
  /** What that file was called when it was uploaded. */
  currentName: string | null;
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
  const noun = kind === "audio" ? "recording" : "image";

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
      attach.set("field", kind === "audio" ? "audioId" : "imageId");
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
    attach.set("field", kind === "audio" ? "audioId" : "imageId");
    attach.set("value", "");
    startBusy(async () => {
      await onAttached(attach);
      router.refresh();
    });
  }

  const working = uploading || busy;

  return (
    <div className="flex flex-col gap-2">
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
        <div className="flex flex-wrap items-center gap-2.5 rounded-[11px] bg-[var(--well)] px-3 py-2.5">
          <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">
            {currentName ?? current}
          </span>
          <button
            type="button"
            onClick={() => pick.current?.click()}
            disabled={working}
            className="a-btn a-btn--ghost a-btn--sm"
          >
            Replace
          </button>
          <button
            type="button"
            onClick={clear}
            disabled={working}
            className="text-[12.5px] text-muted hover:text-[var(--bad)]"
          >
            Remove
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => pick.current?.click()}
          disabled={working}
          className="w-full rounded-[11px] border border-dashed border-line py-3.5 text-[13px] font-medium text-muted transition-colors hover:border-accent hover:text-link disabled:opacity-50"
        >
          {working ? `Uploading…` : `+ Add the ${noun}`}
        </button>
      )}

      {current && kind === "audio" && (
        <audio controls src={`/api/media/${current}`} className="w-full" />
      )}
      {current && kind === "image" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/media/${current}`}
          alt={currentName ?? "The chart this task is about"}
          className="max-h-56 w-full rounded-[11px] object-contain"
        />
      )}

      {error && <p className="text-[12.5px] text-[var(--bad)]">{error}</p>}
    </div>
  );
}
