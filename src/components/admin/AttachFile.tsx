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
        <div className="card file">
          <div className="fr">
            <span className="fi" aria-hidden>
              {kind === "audio" ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M9 18V5l12-2v13" />
                  <circle cx="6" cy="18" r="3" />
                  <circle cx="18" cy="16" r="3" />
                </svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="9" cy="9" r="2" />
                  <path d="m21 15-5-5L5 21" />
                </svg>
              )}
            </span>
            <span className="fn flex-1">{currentName ?? current}</span>
            <button
              type="button"
              onClick={() => pick.current?.click()}
              disabled={working}
              className="btn out sm"
            >
              Change
            </button>
            <button
              type="button"
              onClick={clear}
              disabled={working}
              className="btn gh danger sm"
            >
              Remove
            </button>
          </div>

          {kind === "audio" ? (
            <audio controls src={`/api/media/${current}`} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- a served file id
            <img src={`/api/media/${current}`} alt={currentName ?? "Attached image"} />
          )}
        </div>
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
          className={`drop${over ? " over" : ""}`}
        >
          <span className="di" aria-hidden>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 3v12M8 7l4-4 4 4" />
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            </svg>
          </span>
          {working ? (
            <b>Uploading…</b>
          ) : (
            <>
              <span>
                <b>Click to upload</b> or drag and drop
              </span>
              <span className="sm">{formats}</span>
            </>
          )}
        </button>
      )}

      {error && <p className="err">{error}</p>}
    </div>
  );
}