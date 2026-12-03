"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { primary } from "@/components/admin/ui";

/**
 * Uploads audio and images. Uses XMLHttpRequest rather than fetch for one
 * reason: a Listening recording is 5-15 MB, and only XHR reports upload
 * progress, so the panel can show something moving instead of appearing stuck.
 */

type Failure = { name: string; reason: string };

export function MediaUploader() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [chosen, setChosen] = useState<File[]>([]);
  const [percent, setPercent] = useState<number | null>(null);
  const [failures, setFailures] = useState<Failure[]>([]);
  const [saved, setSaved] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const total = chosen.reduce((sum, f) => sum + f.size, 0);

  const upload = () => {
    if (chosen.length === 0) return;

    setPercent(0);
    setFailures([]);
    setSaved(null);
    setError(null);

    const form = new FormData();
    for (const file of chosen) form.append("file", file);

    const request = new XMLHttpRequest();
    request.open("POST", "/api/admin/media");

    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        setPercent(Math.round((event.loaded / event.total) * 100));
      }
    });

    request.addEventListener("load", () => {
      setPercent(null);
      let body: { saved?: unknown[]; failed?: Failure[]; error?: string };
      try {
        body = JSON.parse(request.responseText);
      } catch {
        setError(`The server replied with ${request.status}, which was not readable.`);
        return;
      }
      if (request.status !== 200) {
        setError(body.error ?? `The upload failed with ${request.status}.`);
        return;
      }
      setSaved(body.saved?.length ?? 0);
      setFailures(body.failed ?? []);
      setChosen([]);
      if (inputRef.current) inputRef.current.value = "";
      // The list of files is rendered on the server, so ask for it again.
      router.refresh();
    });

    request.addEventListener("error", () =>
      setError("The upload failed — the connection dropped."),
    );

    request.send(form);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="audio/*,image/png,image/jpeg,image/webp"
          onChange={(event) => {
            setChosen(Array.from(event.target.files ?? []));
            setSaved(null);
            setError(null);
            setFailures([]);
          }}
          className="block max-w-full text-[13px] text-muted file:mr-3 file:rounded-full file:border file:border-field file:bg-panel file:px-3.5 file:py-1.5 file:text-[12.5px] file:font-medium file:text-foreground"
        />
        <button
          type="button"
          onClick={upload}
          disabled={chosen.length === 0 || percent !== null}
          className={`${primary} disabled:cursor-not-allowed disabled:opacity-40`}
        >
          {percent === null ? "Upload" : "Uploading…"}
        </button>
      </div>

      {chosen.length > 0 && percent === null && (
        <p className="mt-3 text-[13px] text-muted">
          {chosen.length === 1
            ? chosen[0].name
            : `${chosen.length} files`}{" "}
          · {megabytes(total)}
        </p>
      )}

      {percent !== null && (
        <div className="mt-3">
          <div
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Upload progress"
            className="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-tint"
          >
            <div
              className="h-full bg-accent transition-[width] duration-150"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="mt-2 text-[13px] text-muted">
            {percent}% of {megabytes(total)}
            {percent === 100 ? " — saving" : ""}
          </p>
        </div>
      )}

      {saved !== null && saved > 0 && (
        <p className="mt-3 text-[13px] font-medium">
          {saved === 1 ? "1 file uploaded." : `${saved} files uploaded.`} Copy
          the id into the paper&rsquo;s AUDIO or IMAGE line.
        </p>
      )}

      {error && <p className="mt-3 text-[13px] text-red-700">{error}</p>}

      {failures.length > 0 && (
        <ul className="mt-3 space-y-1 text-[13px] text-red-700">
          {failures.map((failure) => (
            <li key={failure.name}>
              <span className="font-medium">{failure.name}</span> — {failure.reason}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function megabytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
