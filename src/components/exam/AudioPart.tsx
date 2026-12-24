"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Lock, Play, Volume2 } from "lucide-react";
import { cn } from "@/components/admin/ui";
import { formatClock } from "@/components/exam/shell";
import { useT } from "@/lib/i18n/client";

/**
 * The recording for one Listening part.
 *
 * Deliberately not `<audio controls>`. The native player lets the candidate
 * scrub back and replay at will, which is not the exam: the multilevel paper
 * plays each recording twice and IELTS plays it once, and neither lets you
 * rewind. So the element is driven from here, there is no seek bar, and the
 * play button stops working once the allowance is used up.
 *
 * Same props and behaviour as before; restyled to the admin panel's look.
 */
export function AudioPart({
  src,
  plays,
  seconds,
  locked,
  lockedReason,
  used = 0,
  onUsed,
}: {
  src: string;
  /** How many times this recording may be played. */
  plays: number;
  /** Its length, where it is known. */
  seconds?: number;
  /** True once the audio phase is over — during answer transfer, say. */
  locked?: boolean;
  lockedReason?: string;
  /**
   * Plays already spent before this component mounted. A candidate who
   * reloads must not get their second listen back — the real exam gives
   * two, and a refresh is not a third.
   */
  used?: number;
  /** Called after each play, so the count survives a reload. */
  onUsed?: (count: number) => void;
}) {
  const t = useT();
  const ref = useRef<HTMLAudioElement>(null);
  const [played, setPlayed] = useState(used);
  // Held in a ref so the audio listeners below are attached once. Putting
  // the callback in their dependency list would re-attach them on every
  // render of the runner, which restarts playback. Updated in an effect,
  // because writing a ref during render is not allowed.
  const report = useRef(onUsed);
  useEffect(() => {
    report.current = onUsed;
  }, [onUsed]);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(seconds ?? 0);
  const [error, setError] = useState<string | null>(null);

  const spent = played >= plays;
  const disabled = spent || locked === true;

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
      setPlayed((previous) => {
        const next = previous + 1;
        // Told to the runner, which saves it, so a reload cannot win back
        // a listen that has already been spent.
        report.current?.(next);
        return next;
      });
    };
    const onError = () => setError(t.runner.audioFailed);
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
    // The dictionary is deliberately not a dependency: re-attaching these
    // listeners restarts playback, and a language switch must never cost a
    // candidate a listen. The two messages are read when they are needed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      .catch(() => setError(t.runner.audioWontPlay));
    // Same reason as above: `play` is handed to a button, not re-made when
    // the language changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled]);

  const remaining = Math.max(0, length - at);
  const progress = length > 0 ? Math.min(100, (at / length) * 100) : 0;

  return (
    <div className="rounded-xl bg-white p-4 font-sans shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
      {/* Driven from the code above; the element itself is never shown. */}
      <audio ref={ref} src={src} preload="auto" className="hidden" />

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={play}
          disabled={disabled || playing}
          aria-label={playing ? t.runner.audioPlaying : t.runner.audioPlay}
          className={cn(
            "grid size-12 shrink-0 place-items-center rounded-full outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-blue-500/40",
            playing
              ? "bg-blue-50 text-blue-600 ring-1 ring-inset ring-blue-600/20"
              : disabled
                ? "bg-zinc-100 text-zinc-400"
                : "bg-blue-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(15_23_42/0.18)] hover:bg-blue-600/90",
          )}
        >
          {playing ? <Volume2 className="size-5" /> : disabled ? <Lock className="size-4" /> : <Play className="ml-0.5 size-5" fill="currentColor" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-medium text-zinc-950">
              {playing ? t.runner.audioPlaying : spent ? t.runner.audioFinished : t.runner.audioRecording}
            </span>
            <span className="text-xs tabular-nums text-zinc-500">
              {playing ? t.runner.audioLeft(formatClock(remaining)) : length > 0 ? formatClock(length) : ""}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={Math.round(progress)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t.runner.howFarThrough}
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100"
          >
            <div className="h-full rounded-full bg-blue-600 transition-[width] duration-200" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-2 flex items-center gap-1.5" aria-label={t.runner.audioUsed(played, plays)}>
            {Array.from({ length: plays }, (_, i) => (
              <span key={i} className={cn("h-1 w-5 rounded-full", i < played ? "bg-zinc-300" : "bg-blue-600")} />
            ))}
            <span className="ml-1 text-xs text-zinc-500">
              {t.runner.audioPlaysLeft(
                plays === 1 ? t.runner.playsOnce : plays === 2 ? t.runner.playsTwice : t.runner.playsTimes(plays),
                Math.max(0, plays - played),
              )}
            </span>
          </div>
        </div>
      </div>

      <p className={cn("mt-3 border-t border-zinc-950/[0.06] pt-3 text-[13px] leading-relaxed", error ? "font-medium text-red-700" : "text-zinc-500")}>
        {error
          ? error
          : locked
            ? (lockedReason ?? t.runner.audioOver)
            : spent
              ? t.runner.audioSpent
              : playing
                ? t.runner.audioWhilePlaying
                : t.runner.audioPressPlay}
      </p>
    </div>
  );
}
