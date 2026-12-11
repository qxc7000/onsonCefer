"use client";
// Speaking at the centre: one take per part, strictly in order, no going back.
// Each recording is uploaded the moment its part ends, retried 3 times; if it
// still fails the candidate is told to call the desk and nothing moves on, so a
// recording is never lost silently.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Loader2, Mic, MicOff } from "lucide-react";
import { cn } from "@/components/admin/ui";
import { ExamCover, backButton, examText, formatClock, spellDuration, submitButton } from "@/components/exam/shell";
import { sectionOf, specFor } from "@/lib/exam/spec";
import type { ReadingPaper } from "@/lib/exam/types";

type Stage = "cover" | "prep" | "speaking" | "uploading" | "between" | "failed" | "done";

function pickMimeType(): string | undefined {
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  if (typeof MediaRecorder === "undefined") return undefined;
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

export function SpeakingCentre({
  paper,
  uploadPart,
  onFinish,
}: {
  paper: ReadingPaper;
  /** Stores one recording. Throw to signal failure; it is retried 3 times. */
  uploadPart: (part: number, audio: Blob, seconds: number) => Promise<void>;
  /** Called once, after the last part is stored. */
  onFinish: () => void | Promise<void>;
}) {
  const section = useMemo(() => sectionOf(specFor(paper.exam), "speaking"), [paper.exam]);
  const shapes = section?.speakingParts ?? [];
  const total = paper.parts.length;

  const [stage, setStage] = useState<Stage>("cover");
  const [index, setIndex] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [saved, setSaved] = useState<number[]>([]);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const pendingRef = useRef<{ part: number; blob: Blob; seconds: number } | null>(null);

  const part = paper.parts[index];
  const shape = shapes[index];
  const stageLabel = shape ? `Part ${shape.stage}` : `Part ${part?.part}`;

  const releaseMic = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);
  useEffect(() => releaseMic, [releaseMic]);

  const askForMic = useCallback(async (): Promise<boolean> => {
    if (streamRef.current) return true;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicError("This browser can't record. Tell the desk.");
      return false;
    }
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMicError(null);
      return true;
    } catch {
      setMicError("The microphone was blocked. Tell the desk.");
      return false;
    }
  }, []);

  /** Upload the pending take, up to 3 attempts. */
  const store = useCallback(async () => {
    const pending = pendingRef.current;
    if (!pending) return;
    setStage("uploading");
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await uploadPart(pending.part, pending.blob, pending.seconds);
        pendingRef.current = null;
        setSaved((s) => [...s, pending.part]);
        if (index === total - 1) {
          releaseMic();
          setStage("done");
          try {
            await onFinish();
          } catch {
            setMicError("All answers are saved, but finishing failed. Tell the desk.");
          }
        } else {
          setStage("between");
        }
        return;
      } catch {
        if (attempt < 3) await new Promise((r) => setTimeout(r, 1000 * attempt));
      }
    }
    setStage("failed");
  }, [uploadPart, onFinish, index, total, releaseMic]);

  const startRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) {
      setMicError("The microphone is no longer available. Tell the desk.");
      return;
    }
    chunksRef.current = [];
    const mimeType = pickMimeType();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    recorderRef.current = recorder;
    startedAtRef.current = Date.now();
    const number = paper.parts[index].part;
    recorder.addEventListener("dataavailable", (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    });
    recorder.addEventListener("stop", () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
      pendingRef.current = { part: number, blob, seconds: Math.round((Date.now() - startedAtRef.current) / 1000) };
      void store();
    });
    recorder.start();
  }, [paper.parts, index, store]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    recorderRef.current = null;
  }, []);

  /** Shows part i: thinking time if it has some, else records straight away. */
  const begin = useCallback(
    (i: number) => {
      const p = paper.parts[i];
      const prep = p.speaking?.prepSeconds ?? 0;
      setIndex(i);
      if (prep > 0) {
        setSeconds(prep);
        setStage("prep");
      } else {
        setSeconds(p.speaking?.speakSeconds ?? 0);
        setStage("speaking");
      }
    },
    [paper.parts],
  );

  // Recording starts when the "speaking" stage begins for the current part.
  useEffect(() => {
    if (stage === "speaking" && !recorderRef.current) startRecording();
  }, [stage, startRecording]);

  // The countdown that drives prep and speaking.
  useEffect(() => {
    if (stage !== "prep" && stage !== "speaking") return;
    const id = setInterval(() => {
      setSeconds((previous) => {
        if (previous > 1) return previous - 1;
        clearInterval(id);
        if (stage === "prep") {
          setSeconds(paper.parts[index].speaking?.speakSeconds ?? 0);
          setStage("speaking");
        } else {
          stopRecording();
        }
        return 0;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [stage, index, paper.parts, stopRecording]);

  if (stage === "cover") {
    const spoken = paper.parts.reduce((sum, p) => sum + (p.speaking?.speakSeconds ?? 0), 0);
    return (
      <ExamCover
        section="Speaking"
        title="Speaking"
        rows={[
          { label: "Questions", value: String(total) },
          { label: "Speaking time", value: spellDuration(spoken) },
          { label: "Order", value: "One by one, no going back" },
        ]}
        blurb={<>Each question gives you thinking time where the exam does, then records you for a fixed time. Speak clearly towards the microphone.</>}
        startLabel="Allow the microphone and begin"
        onStart={() => {
          void (async () => {
            if (await askForMic()) begin(0);
          })();
        }}
        note="Question 1 starts as soon as the microphone is allowed."
        extra={micError ? <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-inset ring-red-600/15">{micError}</p> : undefined}
      />
    );
  }

  if (stage === "done") {
    return (
      <div className="grid min-h-screen place-items-center bg-zinc-50/70 px-6 font-sans">
        <div className="text-center">
          <Loader2 className="mx-auto size-6 animate-spin text-blue-600" />
          <p className="mt-3 text-base font-semibold text-zinc-950">Finishing Speaking…</p>
          {micError ? <p className="mt-2 text-sm font-medium text-red-700">{micError}</p> : null}
        </div>
      </div>
    );
  }

  const images = part.speaking?.imageIds ?? [];
  const argument = part.speaking?.argument;
  const recording = stage === "speaking";

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/60 font-sans text-zinc-900 antialiased">
      <header className="sticky top-0 z-10 border-b border-zinc-950/[0.08] bg-white/90 backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between gap-4 px-5">
          <span className="text-[15px] font-semibold text-zinc-950">Speaking</span>
          <div className="flex items-center gap-1.5" aria-label={`Question ${index + 1} of ${total}`}>
            {paper.parts.map((p, i) => (
              <span
                key={p.part}
                className={cn(
                  "h-1.5 w-6 rounded-full",
                  saved.includes(p.part) ? "bg-blue-600" : i === index ? "bg-blue-300" : "bg-zinc-200",
                )}
              />
            ))}
            <span className="ml-2 text-[13px] tabular-nums text-zinc-500">{index + 1} / {total}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-8">
        <div className="mb-3 flex items-center gap-2">
          <span className="rounded-md bg-zinc-950 px-2 py-0.5 text-xs font-semibold text-white">{stageLabel}</span>
          <span className="text-[13px] text-zinc-500">Question {index + 1}</span>
        </div>

        {part.instruction ? <p className="text-sm font-medium text-zinc-600">{part.instruction}</p> : null}
        {part.passage.title ? <h1 className={cn(examText, "mt-2 text-[26px] font-semibold leading-snug text-zinc-950")}>{part.passage.title}</h1> : null}
        <div className="mt-3 space-y-2">
          {part.passage.paragraphs.map((paragraph, i) => (
            <p key={i} className={cn(examText, "text-[19px] leading-relaxed text-zinc-900")}>{paragraph.text}</p>
          ))}
        </div>

        {images.length ? (
          <div className={cn("mt-5 grid gap-3", images.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
            {images.map((id, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- a served file id, not a build-time asset
              <img key={`${id}-${i}`} src={`/api/media/${id}`} alt={`Picture ${i + 1}`} className="aspect-[4/3] w-full rounded-xl object-cover ring-1 ring-zinc-950/10" />
            ))}
          </div>
        ) : null}

        {argument ? (
          <div className="mt-5 grid grid-cols-2 gap-3 max-sm:grid-cols-1">
            {(["for", "against"] as const).map((side) => (
              <div key={side} className="rounded-xl bg-white p-4 ring-1 ring-zinc-950/[0.08]">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">{side === "for" ? "For" : "Against"}</p>
                <ul className={cn(examText, "list-disc space-y-1 pl-5 text-[16px] text-zinc-900")}>
                  {argument[side].map((point, i) => <li key={i}>{point}</li>)}
                </ul>
              </div>
            ))}
          </div>
        ) : null}

        <div className="mt-8 overflow-hidden rounded-2xl bg-white text-center shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
          {stage === "prep" ? (
            <div className="px-6 py-7">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Thinking time</p>
              <p className="mt-1 text-5xl font-semibold tabular-nums tracking-tight text-zinc-950">{formatClock(seconds)}</p>
              <p className="mt-2 text-sm text-zinc-500">Recording starts by itself at zero.</p>
            </div>
          ) : recording ? (
            <div className="px-6 py-7">
              <p className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider text-red-600">
                <span className="relative flex size-2.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-400 opacity-60" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-red-600" />
                </span>
                Recording
              </p>
              <p className="mt-1 text-5xl font-semibold tabular-nums tracking-tight text-zinc-950">{formatClock(seconds)}</p>
              <button type="button" onClick={stopRecording} className={cn(backButton, "mt-4")}>I&apos;ve finished early</button>
            </div>
          ) : stage === "uploading" ? (
            <div className="px-6 py-7">
              <Loader2 className="mx-auto size-6 animate-spin text-blue-600" />
              <p className="mt-2 text-sm font-medium text-zinc-700">Saving your answer…</p>
            </div>
          ) : stage === "failed" ? (
            <div className="bg-red-50 px-6 py-7">
              <MicOff className="mx-auto size-6 text-red-600" />
              <p className="mt-2 text-base font-semibold text-red-700">Your answer didn&apos;t save. Call the desk.</p>
              <p className="mt-1 text-sm text-red-700/80">Don&apos;t close this screen. The recording is kept here.</p>
              <button type="button" onClick={() => void store()} className={cn(submitButton, "mt-4")}>Try again</button>
            </div>
          ) : (
            <div className="px-6 py-7">
              <p className="flex items-center justify-center gap-2 text-base font-semibold text-zinc-950">
                <Check className="size-5 text-blue-600" />Question {index + 1} saved
              </p>
              <button type="button" onClick={() => begin(index + 1)} className={cn(submitButton, "mt-4 h-11 px-6 text-[15px]")}>
                <Mic className="size-4" />Next question
              </button>
            </div>
          )}
        </div>
        {micError ? <p className="mt-4 text-center text-sm font-medium text-red-700">{micError}</p> : null}
      </main>
    </div>
  );
}
