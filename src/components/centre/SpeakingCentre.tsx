"use client";

// Speaking at the centre: one take per part, strictly in order, no going back.
// Each recording is uploaded the moment its part ends, retried 3 times; if it
// still fails the candidate is told to call the desk and nothing moves on, so a
// recording is never lost silently. The uploads are what the Speaking teacher
// hears in /admin/mark/speaking.
//
// Before question 1 the candidate checks the microphone: the bar must move when
// they speak. While recording, the same bar shows the room can hear them.

import { type MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Loader2, Mic, MicOff } from "lucide-react";
import { cn } from "@/components/admin/ui";
import { buttonClass } from "@/components/ui/button-styles";
import { ExamBar, ExamCover, HandingIn, backButton, examText, formatClock, spellDuration, submitButton } from "@/components/exam/shell";
import { sectionOf, specFor } from "@/lib/exam/spec";
import type { ReadingPaper } from "@/lib/exam/types";
import { useT } from "@/lib/i18n/client";

type Stage = "cover" | "check" | "prep" | "speaking" | "uploading" | "between" | "failed" | "done";

function pickMimeType(): string | undefined {
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  if (typeof MediaRecorder === "undefined") return undefined;
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

/**
 * Live microphone level, 0–1. Writes straight to the bars' style through a ref
 * (no re-render per frame) and reports whether any voice was heard.
 */
function useMicLevel(stream: MediaStream | null, active: boolean) {
  const bars = useRef<HTMLSpanElement[]>([]);
  const [heard, setHeard] = useState(false);

  useEffect(() => {
    if (!stream || !active) return;
    type WithWebkit = typeof window & { webkitAudioContext?: typeof AudioContext };
    const Ctor = window.AudioContext ?? (window as WithWebkit).webkitAudioContext;
    if (!Ctor) return;
    const context = new Ctor();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    let raf = 0;
    let smooth = 0;
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      smooth = smooth * 0.75 + Math.min(1, rms * 6) * 0.25;
      if (smooth > 0.12) setHeard(true);
      bars.current.forEach((bar, i) => {
        if (!bar) return;
        const threshold = (i + 1) / (bars.current.length + 1);
        bar.style.opacity = smooth >= threshold * 0.9 ? "1" : "0.18";
      });
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      source.disconnect();
      void context.close();
    };
  }, [stream, active]);

  return { bars, heard };
}

function LevelMeter({ bars, tone = "blue" }: { bars: MutableRefObject<HTMLSpanElement[]>; tone?: "blue" | "red" }) {
  return (
    <div className="flex h-6 items-end justify-center gap-1" aria-hidden>
      {Array.from({ length: 12 }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            if (el) bars.current[i] = el;
          }}
          className={cn("w-1.5 rounded-full opacity-[0.18] transition-opacity duration-75", tone === "red" ? "bg-red-500" : "bg-blue-600")}
          style={{ height: `${30 + i * 6}%` }}
        />
      ))}
    </div>
  );
}

/** A countdown ring: full at the start, empty at zero. */
function RingTimer({ seconds, total, tone }: { seconds: number; total: number; tone: "zinc" | "red" }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const left = total > 0 ? seconds / total : 0;
  return (
    <div className="relative mx-auto size-[136px]">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="6" className="stroke-zinc-100" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - left)}
          className={cn("transition-[stroke-dashoffset] duration-1000 ease-linear", tone === "red" ? "stroke-red-500" : "stroke-blue-600")}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[32px] font-semibold tabular-nums tracking-tight text-zinc-950">
        {formatClock(seconds)}
      </span>
    </div>
  );
}

export function SpeakingCentre({
  paper,
  uploadPart,
  onFinish,
  candidate,
  resume,
  onProgress,
}: {
  paper: ReadingPaper;
  /** Stores one recording. Throw to signal failure; it is retried 3 times. */
  uploadPart: (part: number, audio: Blob, seconds: number) => Promise<void>;
  /** Called once, after the last part is stored. */
  onFinish: () => void | Promise<void>;
  /** The student's name, shown in the top bar. */
  candidate?: string;
  /**
   * Picking the section up again. Speaking is one way, so there is nothing
   * to restore except which parts are already recorded — the candidate
   * carries on at the first one that is not.
   */
  resume?: { recorded: number[]; expired: boolean };
  /** Called when a part has been stored, so the position survives a reload. */
  onProgress?: (p: { recorded: number[] }) => void;
}) {
  const t = useT();
  const section = useMemo(() => sectionOf(specFor(paper.exam), "speaking"), [paper.exam]);
  const shapes = section?.speakingParts ?? [];
  const total = paper.parts.length;

  // Resuming goes back to the cover, so the microphone is checked again on
  // whatever machine they are now sitting at — but the parts already stored
  // are not asked for a second time.
  const [stage, setStage] = useState<Stage>("cover");
  const [index, setIndex] = useState(() => {
    const done = resume?.recorded ?? [];
    const at = paper.parts.findIndex((p) => !done.includes(p.part));
    return at === -1 ? 0 : at;
  });
  const [seconds, setSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [saved, setSaved] = useState<number[]>(() => resume?.recorded ?? []);
  // In a ref so the upload callback below keeps a stable identity; a new
  // one each render would restart the retry logic mid-upload.
  const report = useRef(onProgress);
  useEffect(() => {
    report.current = onProgress;
  }, [onProgress]);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const pendingRef = useRef<{ part: number; blob: Blob; seconds: number } | null>(null);

  const part = paper.parts[index];
  const shape = shapes[index];
  const stageLabel = t.runner.partN(shape ? shape.stage : (part?.part ?? 1));

  const meter = useMicLevel(stream, stage === "check" || stage === "speaking");

  const releaseMic = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
  }, []);
  useEffect(() => releaseMic, [releaseMic]);

  const askForMic = useCallback(async (): Promise<boolean> => {
    if (streamRef.current) return true;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicError(t.runner.micNoRecord);
      return false;
    }
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      setStream(streamRef.current);
      setMicError(null);
      return true;
    } catch {
      setMicError(t.runner.micBlocked);
      return false;
    }
    // The dictionary is read when the failure happens, not captured as a
    // dependency: re-making this callback on a language switch would ripple
    // into the effects that drive the clock and the recorder.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        setSaved((s) => {
          const next = [...s, pending.part];
          // Saved at once: a part that reached the server must never be
          // asked for again after a reload.
          report.current?.({ recorded: next });
          return next;
        });
        if (index === total - 1) {
          releaseMic();
          setStage("done");
          try {
            await onFinish();
          } catch {
            setMicError(t.runner.savedNotFinished);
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
    // The dictionary is read when the failure happens, not captured as a
    // dependency: re-making this callback on a language switch would ripple
    // into the effects that drive the clock and the recorder.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploadPart, onFinish, index, total, releaseMic]);

  const startRecording = useCallback(() => {
    const current = streamRef.current;
    if (!current) {
      setMicError(t.runner.micGone);
      return;
    }
    chunksRef.current = [];
    const mimeType = pickMimeType();
    const recorder = new MediaRecorder(current, mimeType ? { mimeType } : undefined);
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
    // The dictionary is read when the failure happens, not captured as a
    // dependency: re-making this callback on a language switch would ripple
    // into the effects that drive the clock and the recorder.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  /* ---------------- cover + microphone check ---------------- */
  if (stage === "cover" || stage === "check") {
    const spoken = paper.parts.reduce((sum, p) => sum + (p.speaking?.speakSeconds ?? 0), 0);
    const checking = stage === "check";
    return (
      <ExamCover
        section="Speaking"
        title={t.runner.speakingTitle}
        candidate={candidate}
        rows={[
          { label: t.runner.questions, value: String(total) },
          { label: t.runner.speakingTime, value: spellDuration(spoken) },
          { label: t.runner.order, value: t.runner.oneByOne },
        ]}
        blurb={t.runner.speakingBlurb}
        extra={
          <div className="mb-4 rounded-xl bg-zinc-50 p-4 ring-1 ring-inset ring-zinc-950/[0.06]">
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-full",
                  checking && meter.heard ? "bg-blue-600 text-white" : "bg-white text-zinc-500 ring-1 ring-zinc-950/10",
                )}
              >
                {checking && meter.heard ? <Check className="size-4" /> : <Mic className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-zinc-900">
                  {!checking ? t.runner.micCheck : meter.heard ? t.runner.micHeard : t.runner.micSayName}
                </p>
                <p className="text-[13px] text-zinc-500">
                  {!checking ? t.runner.micAllowThen : meter.heard ? t.runner.micWorks : t.runner.micBarMoves}
                </p>
              </div>
              {checking ? (
                <div className="w-[120px]">
                  <LevelMeter bars={meter.bars} />
                </div>
              ) : null}
            </div>
            {micError ? (
              <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-inset ring-red-600/15">{micError}</p>
            ) : null}
          </div>
        }
        startLabel={!checking ? t.runner.allowMicrophone : t.runner.startQuestion1}
        startDisabled={checking && !meter.heard}
        onStart={() => {
          if (!checking) {
            void (async () => {
              if (await askForMic()) setStage("check");
            })();
          } else {
            begin(0);
          }
        }}
        note={!checking ? t.runner.micWillAsk : t.runner.micQ1Starts}
      />
    );
  }

  if (stage === "done") {
    return <HandingIn title={t.runner.finishingSpeaking} error={micError} />;
  }

  const images = part.speaking?.imageIds ?? [];
  const argument = part.speaking?.argument;
  const recording = stage === "speaking";
  const prepTotal = part.speaking?.prepSeconds ?? 0;
  const speakTotal = part.speaking?.speakSeconds ?? 0;

  return (
    <div className="flex min-h-dvh flex-col bg-zinc-50/60 font-sans text-zinc-900 antialiased">
      <ExamBar
        section="Speaking"
        detail={t.runner.questionOf(index + 1, total)}
        candidate={candidate}
        action={
          <div className="flex items-center gap-1" aria-label={t.runner.questionOf(index + 1, total)}>
            {paper.parts.map((p, i) => (
              <span
                key={p.part}
                className={cn(
                  "h-1.5 w-5 rounded-full transition-colors duration-300",
                  saved.includes(p.part) ? "bg-zinc-900" : i === index ? "bg-blue-600" : "bg-zinc-200",
                )}
              />
            ))}
          </div>
        }
      />

      <main key={index} className="ex-swap mx-auto grid w-full max-w-5xl flex-1 gap-8 px-6 py-8 lg:grid-cols-[1fr_320px]">
        {/* the question */}
        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="rounded-md bg-zinc-950 px-2 py-0.5 text-xs font-semibold text-white">{stageLabel}</span>
            <span className="text-[13px] text-zinc-500">{t.runner.questionN(index + 1)}</span>
          </div>
          {part.instruction ? <p className="text-sm font-medium text-zinc-600">{part.instruction}</p> : null}
          {part.passage.title ? (
            <h1 className={cn(examText, "mt-2 text-[26px] font-semibold leading-snug text-zinc-950")}>{part.passage.title}</h1>
          ) : null}
          <div className="mt-3 space-y-2">
            {part.passage.paragraphs.map((paragraph, i) => (
              <p key={i} className={cn(examText, "text-[20px] leading-relaxed text-zinc-900")}>
                {paragraph.text}
              </p>
            ))}
          </div>

          {images.length ? (
            <div className={cn("mt-6 grid gap-3", images.length > 1 ? "sm:grid-cols-2" : "grid-cols-1")}>
              {images.map((id, i) => (
                // eslint-disable-next-line @next/next/no-img-element -- a served file id, not a build-time asset
                <img
                  key={`${id}-${i}`}
                  src={`/api/media/${id}`}
                  alt={t.runner.pictureN(i + 1)}
                  className="aspect-[4/3] w-full rounded-xl object-cover ring-1 ring-zinc-950/10"
                />
              ))}
            </div>
          ) : null}

          {argument ? (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {(["for", "against"] as const).map((side) => (
                <div key={side} className="rounded-xl bg-white p-4 ring-1 ring-zinc-950/[0.08]">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">{side === "for" ? t.runner.argFor : t.runner.argAgainst}</p>
                  <ul className={cn(examText, "list-disc space-y-1 pl-5 text-[16px] text-zinc-900")}>
                    {argument[side].map((point, i) => (
                      <li key={i}>{point}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {/* the recorder panel */}
        <aside className="lg:sticky lg:top-[88px] lg:self-start">
          <div className="overflow-hidden rounded-2xl bg-white text-center shadow-[0_1px_2px_rgb(15_23_42/0.04),0_12px_32px_-12px_rgb(15_23_42/0.12)] ring-1 ring-zinc-950/[0.08]">
            {stage === "prep" ? (
              <div className="px-6 py-7">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{t.runner.thinkingTime}</p>
                <div className="mt-4">
                  <RingTimer seconds={seconds} total={prepTotal} tone="zinc" />
                </div>
                <p className="mt-4 text-sm text-zinc-500">{t.runner.recordingStarts}</p>
              </div>
            ) : recording ? (
              <div className="px-6 py-7">
                <p className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider text-red-600">
                  <span className="relative flex size-2.5">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-400 opacity-60" />
                    <span className="relative inline-flex size-2.5 rounded-full bg-red-600" />
                  </span>
                  {t.runner.recordingNow}
                </p>
                <div className="mt-4">
                  <RingTimer seconds={seconds} total={speakTotal} tone="red" />
                </div>
                <div className="mt-4">
                  <LevelMeter bars={meter.bars} tone="red" />
                </div>
                <button type="button" onClick={stopRecording} className={cn(backButton, "mt-5 w-full")}>
                  {t.runner.finishedEarly}
                </button>
              </div>
            ) : stage === "uploading" ? (
              <div className="px-6 py-10">
                <Loader2 className="mx-auto size-6 animate-spin text-blue-600" />
                <p className="mt-3 text-sm font-medium text-zinc-700">{t.runner.savingAnswer}</p>
              </div>
            ) : stage === "failed" ? (
              <div className="bg-red-50 px-6 py-8">
                <MicOff className="mx-auto size-6 text-red-600" />
                <p className="mt-2 text-base font-semibold text-red-700">{t.runner.answerNotSaved}</p>
                <p className="mt-1 text-sm text-red-700/80">{t.runner.keepScreenOpen}</p>
                <button type="button" onClick={() => void store()} className={cn(submitButton, "mt-4 w-full")}>
                  {t.runner.tryAgain}
                </button>
              </div>
            ) : (
              <div className="ui-rise px-6 py-8">
                <span className="mx-auto grid size-11 place-items-center rounded-full bg-zinc-900 text-white">
                  <Check className="size-5" />
                </span>
                <p className="mt-3 text-base font-semibold text-zinc-950">{t.runner.questionSaved(index + 1)}</p>
                <p className="mt-1 text-sm text-zinc-500">{t.runner.questionsLeft(total - index - 1)}</p>
                <button type="button" onClick={() => begin(index + 1)} className={buttonClass("primary", "xl", "mt-5 w-full")}>
                  <Mic />
                  {t.runner.nextQuestion}
                </button>
              </div>
            )}
          </div>
          {micError ? <p className="mt-4 text-center text-sm font-medium text-red-700">{micError}</p> : null}
        </aside>
      </main>
    </div>
  );
}
