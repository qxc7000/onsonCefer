"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatClock } from "@/components/exam/shell";

/**
 * The recording for one Listening part.
 *
 * Deliberately not `<audio controls>`. The native player lets the candidate
 * scrub back and replay at will, which is not the exam: the multilevel paper
 * plays each recording twice and IELTS plays it once, and neither lets you
 * rewind. So the element is driven from here, there is no seek bar, and the
 * play button stops working once the allowance is used up.
 */
export function AudioPart({
  src,
  plays,
  seconds,
  locked,
  lockedReason,
}: {
  src: string;
  /** How many times this recording may be played. */
  plays: number;
  /** Its length, where it is known. */
  seconds?: number;
  /** True once the audio phase is over — during answer transfer, say. */
  locked?: boolean;
  lockedReason?: string;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [played, setPlayed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(seconds ?? 0);
  const [error, setError] = useState<string | null>(null);

  const spent = played >= plays;
  const disabled = spent || locked === true;

  // Keeps the elapsed time in step with the element, which is the real clock.
  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const onTime = () => setAt(Math.floor(element.currentTime));
    const onMeta = () => {
      if (Number.isFinite(element.duration)) setLength(Math.floor(element.duration));
    };
    const onEnd = () => {
      setPlaying(false);
      setAt(0);
      setPlayed((previous) => previous + 1);
    };
    const onError = () =>
      setError("The recording did not load. Check your connection and reload the page.");

    element.addEventListener("timeupdate", onTime);
    element.addEventListener("loadedmetadata", onMeta);
    element.addEventListener("ended", onEnd);
    element.addEventListener("error", onError);
    return () => {
      element.removeEventListener("timeupdate", onTime);
      element.removeEventListener("loadedmetadata", onMeta);
      element.removeEventListener("ended", onEnd);
      element.removeEventListener("error", onError);
    };
  }, []);

  // The clock running out mid-recording stops it, as the room would fall quiet.
  useEffect(() => {
    if (!locked) return;
    const element = ref.current;
    if (element && !element.paused) {
      element.pause();
      setPlaying(false);
    }
  }, [locked]);

  const play = useCallback(() => {
    const element = ref.current;
    if (!element || disabled) return;
    // Always from the beginning: a recording is played whole or not at all.
    element.currentTime = 0;
    void element
      .play()
      .then(() => setPlaying(true))
      .catch(() =>
        setError("The browser would not start the recording. Press play again."),
      );
  }, [disabled]);

  const remaining = Math.max(0, length - at);
  const progress = length > 0 ? Math.min(100, (at / length) * 100) : 0;

  return (
    <div className="rounded-site border border-line bg-tint p-5">
      {/* Driven from the code above; the element itself is never shown. */}
      <audio ref={ref} src={src} preload="auto" className="hidden" />

      <div className="flex items-center justify-between gap-4">
        <p className="text-[12px] font-semibold tracking-[0.06em] text-muted uppercase">
          Recording
        </p>
        <p className="text-[12.5px] text-muted">
          {plays === 1 ? "Played once only" : `Played ${plays} times`} ·{" "}
          {played} of {plays} used
        </p>
      </div>

      <div className="mt-4 flex items-center gap-4">
        <button
          type="button"
          onClick={play}
          disabled={disabled || playing}
          aria-label={playing ? "Playing" : `Play the recording for this part`}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink transition-colors hover:bg-accent-hover disabled:bg-line disabled:text-muted"
        >
          {playing ? (
            <span aria-hidden="true" className="text-[15px] font-semibold tabular-nums">
              ▮▮
            </span>
          ) : (
            <span aria-hidden="true" className="ml-0.5 text-[18px]">
              ▶
            </span>
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div
            role="progressbar"
            aria-valuenow={Math.round(progress)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="How far through the recording"
            className="h-1.5 w-full overflow-hidden rounded-full bg-panel"
          >
            <div
              className="h-full bg-accent transition-[width] duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-2 text-[12.5px] text-muted tabular-nums">
            {playing
              ? `${formatClock(remaining)} left`
              : length > 0
                ? `${formatClock(length)} long`
                : "Length unknown"}
          </p>
        </div>
      </div>

      <p className="mt-4 text-[13px] leading-6 text-muted">
        {error ? (
          <span className="font-medium text-red-700">{error}</span>
        ) : locked ? (
          lockedReason ?? "The listening part of the paper is over."
        ) : spent ? (
          plays === 1
            ? "That was the only play. As in the exam, it cannot be played again."
            : `You have played this ${plays} times. As in the exam, it cannot be played again.`
        ) : playing ? (
          "Answer as you listen. There is no way to rewind."
        ) : (
          "Press play when you are ready. It plays straight through — you cannot pause or rewind."
        )}
      </p>
    </div>
  );
}
