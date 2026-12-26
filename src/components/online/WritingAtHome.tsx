"use client";

import Link from "next/link";

// Writing online, the same as at the centre: the tasks on screen, the answers
// by hand on paper, with the clock. When time is up (or they hand in early)
// the student photographs their pages and uploads them here. The photos go to
// the Writing teacher's queue exactly like the photos the desk uploads.
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Check, ImagePlus, Trash2 } from "lucide-react";
import { cn } from "@/components/admin/ui";
import { UPLOAD_WINDOW_SECONDS } from "@/lib/centre/progress";
import { useT } from "@/lib/i18n/client";
import { buttonClass } from "@/components/ui/button-styles";
import { ExamBar, HandingIn, formatClock } from "@/components/exam/shell";
import { WritingOnPaper } from "@/components/centre/WritingOnPaper";
import type { ReadingPaper } from "@/lib/exam/types";

type Stage = "write" | "upload" | "sending" | "done";

export function WritingAtHome({
  paper,
  candidate,
  resume,
  uploadSeconds = UPLOAD_WINDOW_SECONDS,
  onTimeUp,
  onUpload,
}: {
  paper: ReadingPaper;
  candidate?: string;
  /**
   * Coming back to a started test: still writing (with the time left), or
   * writing is over and only the photos are missing (with the upload time left).
   */
  resume?: { stage: "write"; secondsLeft: number } | { stage: "upload"; secondsLeft: number };
  /**
   * How long they have to upload after writing ends, as the server
   * reckons it. Later uploads are still taken but flagged late for the
   * teacher. Passed in rather than assumed, so this countdown and the
   * server's deadline are the same clock.
   */
  uploadSeconds?: number;
  /** Writing time is over (or handed in early). Record it on the server. */
  onTimeUp: () => Promise<void>;
  /** The photographed pages, in order. Throw to show the error and let them retry. */
  onUpload: (pages: File[]) => Promise<void>;
}) {
  const t = useT();
  const [stage, setStage] = useState<Stage>(resume?.stage === "upload" ? "upload" : "write");
  const [pages, setPages] = useState<{ file: File; url: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(resume?.stage === "upload" ? resume.secondsLeft : uploadSeconds);
  const input = useRef<HTMLInputElement>(null);

  // The upload window counts down; at zero we keep accepting, the server flags it as late.
  useEffect(() => {
    if (stage !== "upload") return;
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [stage]);

  // Previews are object URLs; free them when a page is removed and when leaving.
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const add = (files: FileList | null) => {
    if (!files) return;
    const next = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .map((file) => ({ file, url: URL.createObjectURL(file) }));
    urls.current.push(...next.map((p) => p.url));
    setPages((prev) => [...prev, ...next]);
    setError(null);
  };

  const send = useCallback(async () => {
    setStage("sending");
    setError(null);
    try {
      await onUpload(pages.map((p) => p.file));
      setStage("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : t.runner.photosFailed);
      setStage("upload");
    }
    // The dictionary is read when the failure happens, not captured as a
    // dependency: re-making this callback on a language switch would ripple
    // into the effects that drive the clock and the recorder.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onUpload, pages]);

  if (stage === "write") {
    return (
      <WritingOnPaper
        paper={paper}
        candidate={candidate}
        atHome
        secondsLeft={resume?.stage === "write" ? resume.secondsLeft : undefined}
        onFinish={async () => {
          await onTimeUp();
          setStage("upload");
        }}
      />
    );
  }

  if (stage === "sending") return <HandingIn title={t.runner.uploadingPages} sub={t.runner.photosCount(pages.length)} />;

  if (stage === "done") {
    return (
      <div className="grid min-h-dvh place-items-center bg-zinc-50/70 px-6 font-sans">
        <div className="ui-rise w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-[0_12px_32px_-8px_rgb(15_23_42/0.1)] ring-1 ring-zinc-950/[0.08]">
          <span className="mx-auto grid size-11 place-items-center rounded-full bg-zinc-900 text-white">
            <Check className="size-5" />
          </span>
          <p className="mt-3 text-base font-semibold text-zinc-950">{t.tests.writingSent}</p>
          <p className="mt-1 text-sm leading-relaxed text-zinc-500">{t.tests.writingSentBody}</p>
          <Link href="/profile" className={buttonClass("outline", "lg", "mt-5 w-full")}>
            {t.nav.myTests}
          </Link>
        </div>
      </div>
    );
  }

  // stage === "upload"
  const late = left === 0;
  return (
    <div className="flex min-h-dvh flex-col bg-zinc-50/60 font-sans text-zinc-900 antialiased">
      <ExamBar section="Writing" detail={t.runner.uploadPages} candidate={candidate} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-8">
        <div className="ui-rise rounded-2xl bg-white p-6 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[19px] font-semibold tracking-[-0.01em] text-zinc-950">{t.runner.uploadTitle}</p>
              <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-zinc-500">
                {t.runner.uploadHow}
              </p>
            </div>
            <span
              className={cn(
                "inline-flex h-9 items-center rounded-lg px-3 text-[15px] font-semibold tabular-nums ring-1 ring-inset",
                late ? "bg-red-50 text-red-700 ring-red-600/20" : "bg-white text-zinc-950 ring-zinc-950/10",
              )}
            >
              {late ? t.runner.late : formatClock(left)}
            </span>
          </div>

          <input
            ref={input}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            className="hidden"
            onChange={(e) => {
              add(e.target.files);
              e.target.value = "";
            }}
          />

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {pages.map((p, i) => (
              <figure key={p.url} className="group relative overflow-hidden rounded-lg bg-zinc-100 ring-1 ring-zinc-950/10">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local preview, not a served asset */}
                <img src={p.url} alt={t.runner.pageN(i + 1)} className="aspect-[3/4] w-full object-cover" />
                <figcaption className="absolute left-1.5 top-1.5 rounded-md bg-zinc-950/80 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                  {t.runner.pageN(i + 1)}
                </figcaption>
                <button
                  type="button"
                  aria-label={t.runner.removePage(i + 1)}
                  onClick={() => {
                    URL.revokeObjectURL(p.url);
                    setPages((prev) => prev.filter((x) => x !== p));
                  }}
                  className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-md bg-white/90 text-zinc-700 shadow-sm ring-1 ring-zinc-950/10 hover:text-red-600"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </figure>
            ))}
            <button
              type="button"
              onClick={() => input.current?.click()}
              className="grid aspect-[3/4] place-items-center rounded-lg border-2 border-dashed border-zinc-300 text-zinc-500 transition-colors hover:border-blue-400 hover:bg-blue-50/40 hover:text-blue-700"
            >
              <span className="flex flex-col items-center gap-1.5 text-[13px] font-medium">
                {pages.length ? <ImagePlus className="size-5" /> : <Camera className="size-5" />}
                {pages.length ? t.runner.addPage : t.runner.takePhotos}
              </span>
            </button>
          </div>

          {error ? <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-inset ring-red-600/15">{error}</p> : null}

          <button type="button" disabled={pages.length === 0} onClick={() => void send()} className={buttonClass("primary", "xl", "mt-6 w-full")}>
            {t.runner.handInPages(pages.length)}
          </button>
          <p className="mt-3 text-center text-[13px] text-zinc-500">
            {t.runner.openOnPhone}
          </p>
        </div>
      </main>
    </div>
  );
}
