"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ExamCover,
  backButton,
  formatClock,
  spellDuration,
  submitButton,
} from "@/components/exam/shell";
import { sectionOf, specFor } from "@/lib/exam/spec";
import type { ReadingPaper, ReadingPart } from "@/lib/exam/types";

/**
 * Sits a Speaking paper: one take per part, recorded in the browser.
 *
 * Nothing here marks the recording. Speaking is marked against the official
 * criteria by someone — or something — that can listen, which onsonCefer
 * cannot do yet. The recordings are stored so the candidate can play their own
 * answers back, and no score is invented.
 *
 * The flow is one-way, as the real interview is: read the task, think for the
 * prep time, speak until the time is up, next part. There is no going back and
 * no second take.
 */

type Stage = "cover" | "prep" | "speaking" | "between" | "sending" | "done";

type Recording = { blob: Blob; seconds: number };

/** The first media type the browser will actually record in. */
function pickMimeType(): string | undefined {
  // Chrome and Firefox record webm/opus; Safari records mp4. Passing an
  // unsupported type throws, so the list is tried in order and an undefined
  // result means "let the browser choose".
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  if (typeof MediaRecorder === "undefined") return undefined;
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

export function SpeakingRunner({ paper }: { paper: ReadingPaper }) {
  const spec = useMemo(() => specFor(paper.exam), [paper.exam]);
  const section = sectionOf(spec, "speaking");

  const [stage, setStage] = useState<Stage>("cover");
  const [partIndex, setPartIndex] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [recordings, setRecordings] = useState<Record<number, Recording>>({});
  const [micError, setMicError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ id: string } | { error: string } | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingsRef = useRef<Record<number, Recording>>({});
  const startedAtRef = useRef<number>(0);

  const part: ReadingPart | undefined = paper.parts[partIndex];
  const total = paper.parts.length;

  /** Hands the microphone back, so the browser's recording light goes out. */
  const releaseMic = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => releaseMic, [releaseMic]);

  /** Asks for the microphone. Called from the cover sheet's button. */
  const askForMic = useCallback(async (): Promise<boolean> => {
    if (streamRef.current) return true;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicError(
        "This browser cannot record audio. Chrome, Edge, Firefox and Safari all can — try one of those.",
      );
      return false;
    }
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMicError(null);
      return true;
    } catch {
      setMicError(
        "The microphone was refused. Allow it in the address bar, then press the button again.",
      );
      return false;
    }
  }, []);

  /** Sends every recording in one request. */
  const submit = useCallback(
    async (finished: Record<number, Recording>) => {
      setStage("sending");
      releaseMic();

      const form = new FormData();
      form.set("exam", paper.exam);
      form.set("skill", "speaking");
      form.set("slug", paper.slug);
      for (const p of paper.parts) {
        const recording = finished[p.part];
        if (!recording) continue;
        // The extension does not matter — the server reads the blob's type.
        form.set(`audio-${p.part}`, recording.blob, `part-${p.part}`);
        form.set(`seconds-${p.part}`, String(recording.seconds));
      }

      try {
        const response = await fetch("/api/submissions", {
          method: "POST",
          body: form,
        });
        const body = await response.json();
        setSent(
          response.ok && body.id
            ? { id: body.id }
            : { error: body.error ?? "The recordings did not save." },
        );
      } catch {
        setSent({ error: "The recordings did not reach the server." });
      } finally {
        setStage("done");
      }
    },
    [paper, releaseMic],
  );

  /** Starts recording the current part. */
  const startRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) {
      setMicError("The microphone is no longer available.");
      return;
    }

    chunksRef.current = [];
    const mimeType = pickMimeType();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    recorderRef.current = recorder;
    startedAtRef.current = Date.now();

    recorder.addEventListener("dataavailable", (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    });

    recorder.addEventListener("stop", () => {
      const blob = new Blob(chunksRef.current, {
        type: recorder.mimeType || "audio/webm",
      });
      const spoken = Math.round((Date.now() - startedAtRef.current) / 1000);

      // Held in a ref as well as in state: the last part submits from inside
      // this handler, and state set a moment ago would not be readable yet.
      // The closure belongs to the part that was being recorded, so a later
      // part cannot overwrite the wrong entry.
      recordingsRef.current = {
        ...recordingsRef.current,
        [paper.parts[partIndex].part]: { blob, seconds: spoken },
      };
      setRecordings(recordingsRef.current);

      // Nothing left to record, so the paper goes in by itself.
      if (partIndex === paper.parts.length - 1) {
        void submit(recordingsRef.current);
      }
    });

    recorder.start();
  }, [paper.parts, partIndex, submit]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    recorderRef.current = null;
  }, []);

  /** Moves to the next part, or finishes the paper. */
  const advance = useCallback(() => {
    const next = partIndex + 1;
    if (next < total) {
      setPartIndex(next);
      const following = paper.parts[next];
      setSeconds(following.speaking?.prepSeconds ?? 0);
      setStage((following.speaking?.prepSeconds ?? 0) > 0 ? "prep" : "between");
      return;
    }
    setStage("between");
  }, [partIndex, total, paper.parts]);

  // ---- the countdown that drives prep and speaking -----------------------
  useEffect(() => {
    if (stage !== "prep" && stage !== "speaking") return;

    const id = setInterval(() => {
      setSeconds((previous) => {
        if (previous > 1) return previous - 1;
        clearInterval(id);

        if (stage === "prep") {
          // Thinking time is over: the recording starts on its own, as the
          // examiner would simply begin.
          const current = paper.parts[partIndex];
          setSeconds(current.speaking?.speakSeconds ?? 0);
          setStage("speaking");
          startRecording();
        } else {
          stopRecording();
          setStage("between");
        }
        return 0;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [stage, partIndex, paper.parts, startRecording, stopRecording]);

  // ---- cover sheet --------------------------------------------------------
  if (stage === "cover") {
    const spoken = paper.parts.reduce(
      (sum, p) => sum + (p.speaking?.speakSeconds ?? 0),
      0,
    );
    return (
      <ExamCover
        section={section?.name ?? "Speaking"}
        title={paper.title}
        rows={[
          { label: "Parts", value: String(total) },
          { label: "Speaking time", value: spellDuration(spoken) },
          { label: "Marking", value: "Not marked — recorded only" },
        ]}
        blurb={
          <>
            Each part gives you thinking time, then records you for a fixed
            length. It runs straight through, as the real interview does:
            there is no going back and no second take.
          </>
        }
        startLabel="Allow the microphone and begin"
        note={
          <>
            Part 1 starts as soon as the microphone is allowed. Each part
            records once, for the length shown, and then moves on by itself.
          </>
        }
        onStart={() => {
          void (async () => {
            if (!(await askForMic())) return;
            const first = paper.parts[0];
            const prep = first.speaking?.prepSeconds ?? 0;
            setSeconds(prep > 0 ? prep : (first.speaking?.speakSeconds ?? 0));
            if (prep > 0) {
              setStage("prep");
            } else {
              setStage("speaking");
              startRecording();
            }
          })();
        }}
        extra={
          <div className="mt-6 rounded-site border border-line bg-tint p-4">
            <p className="text-[13.5px] leading-6 text-muted">
              Your browser will ask for the microphone when you press the
              button. The recordings are stored so you can listen back to them;
              onsonCefer cannot mark Speaking yet, so you will not be given a
              band.
            </p>
            {micError && (
              <p className="mt-3 text-[13.5px] font-medium text-red-700">
                {micError}
              </p>
            )}
          </div>
        }
      />
    );
  }

  // ---- finished -----------------------------------------------------------
  if (stage === "sending" || stage === "done") {
    return (
      <Finished
        paper={paper}
        recordings={recordings}
        sending={stage === "sending"}
        sent={sent}
      />
    );
  }

  // ---- running ------------------------------------------------------------
  const recording = stage === "speaking";
  const waiting = stage === "between";

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-10 border-b border-line bg-panel/85 px-4 backdrop-blur-xl">
        <div className="flex h-12 items-center justify-between gap-3">
          <span className="text-[14.5px] font-semibold">{paper.title}</span>
          <span className="text-[13px] text-muted">
            Part {part.part} of {total}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-12">
        <h1 className="text-[13px] font-medium tracking-wide text-muted uppercase">
          {part.passage.title}
        </h1>

        <p className="mt-4 text-[15px] leading-7">{part.instruction}</p>

        {part.passage.intro && (
          <p className="mt-4 text-[14.5px] leading-7 italic">
            {part.passage.intro}
          </p>
        )}

        <div className="mt-5 space-y-3">
          {part.passage.paragraphs.map((paragraph, index) => (
            <p key={index} className="text-[15px] leading-7">
              {paragraph.label && (
                <span className="mr-2 font-semibold">{paragraph.label}</span>
              )}
              {paragraph.text}
            </p>
          ))}
        </div>

        <div className="mt-10 rounded-site border border-line bg-tint p-6 text-center">
          {stage === "prep" && (
            <>
              <p className="text-[13px] font-medium tracking-wide text-muted uppercase">
                Thinking time
              </p>
              <p className="mt-2 text-[40px] font-semibold tabular-nums">
                {formatClock(seconds)}
              </p>
              <p className="mt-2 text-[13.5px] text-muted">
                Recording starts on its own when this reaches zero.
              </p>
            </>
          )}

          {recording && (
            <>
              <p className="flex items-center justify-center gap-2 text-[13px] font-medium tracking-wide text-red-700 uppercase">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-red-600"
                />
                Recording
              </p>
              <p className="mt-2 text-[40px] font-semibold tabular-nums">
                {formatClock(seconds)}
              </p>
              <button
                type="button"
                onClick={() => {
                  stopRecording();
                  setStage("between");
                }}
                className={`${backButton} mt-4`}
              >
                Finished early
              </button>
            </>
          )}

          {waiting && (
            <>
              <p className="text-[15px] font-semibold">
                Part {part.part} recorded.
              </p>
              {partIndex < total - 1 ? (
                <button
                  type="button"
                  onClick={advance}
                  className={`${submitButton} mt-4`}
                >
                  Go on to Part {paper.parts[partIndex + 1].part}
                </button>
              ) : (
                <p className="mt-2 text-[13.5px] text-muted">
                  Sending your recordings…
                </p>
              )}
            </>
          )}
        </div>

        {micError && (
          <p className="mt-6 text-[13.5px] font-medium text-red-700">
            {micError}
          </p>
        )}
      </main>
    </div>
  );
}

/** The page once every part is recorded and sent. */
function Finished({
  paper,
  recordings,
  sending,
  sent,
}: {
  paper: ReadingPaper;
  recordings: Record<number, Recording>;
  sending: boolean;
  sent: { id: string } | { error: string } | null;
}) {
  // Local playback, so the candidate can listen back even if the upload
  // failed. Derived rather than stored: these are a view of the recordings,
  // not state of their own.
  const urls = useMemo(() => {
    const made: Record<number, string> = {};
    for (const [number, recording] of Object.entries(recordings)) {
      made[Number(number)] = URL.createObjectURL(recording.blob);
    }
    return made;
  }, [recordings]);

  // Each URL pins its blob in memory until it is handed back.
  useEffect(
    () => () => Object.values(urls).forEach(URL.revokeObjectURL),
    [urls],
  );

  return (
    <div className="flex min-h-full flex-col">
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-14">
        <h1 className="text-[30px] font-medium tracking-[-0.035em]">
          {sending ? "Sending your recordings…" : "That is the whole paper."}
        </h1>

        <p className="mt-4 text-[14.5px] leading-7 text-muted">
          Speaking is marked against the official criteria by someone who can
          listen, which onsonCefer cannot do yet — so there is no band and no
          score here. Play your answers back below.
        </p>

        {!sending && sent && "id" in sent && (
          <p className="mt-4 text-[14px] leading-7 text-muted">
            Your recordings are saved under{" "}
            <Link
              href={`/account/submissions/${sent.id}`}
              className="font-medium text-link underline"
            >
              this reference
            </Link>
            . Keep the link if you want to hear them again later.
          </p>
        )}

        {!sending && sent && "error" in sent && (
          <p className="mt-4 text-[14px] leading-7 text-red-700">
            {sent.error} You can still play them below, but they will be gone
            when you leave this page.
          </p>
        )}

        <div className="mt-10 space-y-8">
          {paper.parts.map((part) => (
            <section key={part.part}>
              <h2 className="border-b border-line pb-2 text-[17px] font-semibold tracking-[-0.02em]">
                Part {part.part}
                <span className="ml-3 text-[13px] font-normal text-muted">
                  {recordings[part.part]
                    ? `${recordings[part.part].seconds} seconds`
                    : "nothing recorded"}
                </span>
              </h2>
              {urls[part.part] ? (
                <audio controls src={urls[part.part]} className="mt-3 h-10 w-full" />
              ) : (
                <p className="mt-3 text-[14px] text-muted italic">
                  Nothing was recorded for this part.
                </p>
              )}
            </section>
          ))}
        </div>

        <Link
          href={`/test/${paper.exam}/speaking`}
          className={`${backButton} mt-10 inline-block`}
        >
          Back to Speaking
        </Link>
      </main>
    </div>
  );
}
