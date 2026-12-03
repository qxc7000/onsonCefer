"use client";

import { useState, useTransition } from "react";
import { deleteMediaFile } from "@/lib/admin/actions";
import { danger, secondary } from "@/components/admin/ui";

/** One uploaded file, as the page hands it over (dates serialise to strings). */
export type MediaRow = {
  id: string;
  type: string;
  bytes: number;
  uploadedAt: string;
  /** Which part points at it, if any — the file cannot be deleted while so. */
  usedBy: string | null;
};

export function MediaList({ files }: { files: MediaRow[] }) {
  if (files.length === 0) {
    return (
      <p className="text-[14px] leading-7 text-muted">
        Nothing uploaded yet. Listening papers need a recording per part, and an
        IELTS Writing Task 1 needs its chart.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-line">
      {files.map((file) => (
        <Row key={file.id} file={file} />
      ))}
    </ul>
  );
}

function Row({ file }: { file: MediaRow }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const audio = file.type.startsWith("audio/");

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <code className="font-mono text-[13.5px] break-all">{file.id}</code>
          <p className="mt-1 text-[12.5px] text-muted">
            {audio ? "Audio" : "Image"} · {megabytes(file.bytes)} ·{" "}
            {new Date(file.uploadedAt).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
            {file.usedBy && <> · used by {file.usedBy}</>}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            className={secondary}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(file.id);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              } catch {
                // Clipboard access can be refused; the id is on screen anyway.
                setError("Could not copy — select the id and copy it by hand.");
              }
            }}
          >
            {copied ? "Copied" : "Copy id"}
          </button>
          <button
            type="button"
            disabled={pending || file.usedBy !== null}
            title={
              file.usedBy
                ? `${file.usedBy} still uses this file`
                : undefined
            }
            className={`${danger} disabled:cursor-not-allowed disabled:text-muted disabled:hover:bg-transparent`}
            onClick={() =>
              start(async () => {
                const result = await deleteMediaFile(file.id);
                setError("error" in result ? result.error : null);
              })
            }
          >
            Delete
          </button>
        </div>
      </div>

      {audio && (
        // Lets the author confirm the right recording went up without leaving
        // the panel. preload="none" so the list does not fetch every file.
        <audio
          controls
          preload="none"
          src={`/api/media/${file.id}`}
          className="mt-3 h-9 w-full max-w-md"
        />
      )}
      {!audio && (
        // eslint-disable-next-line @next/next/no-img-element -- a served file id, not a build-time asset
        <img
          src={`/api/media/${file.id}`}
          alt=""
          className="mt-3 max-h-40 rounded-md border border-line"
        />
      )}

      {error && <p className="mt-2 text-[13px] text-red-700">{error}</p>}
    </li>
  );
}

function megabytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
