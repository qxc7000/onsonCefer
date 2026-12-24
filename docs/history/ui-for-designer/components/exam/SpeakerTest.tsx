"use client";

import { useRef, useState } from "react";

/**
 * Lets the candidate confirm they can hear before the clock starts.
 *
 * It plays a generated tone rather than a clip of the paper's own audio — a
 * sample taken from the recording would give part of the test away — and
 * rather than a sound file, which would be one more asset to ship and keep.
 */
export function SpeakerTest() {
  const [state, setState] = useState<"idle" | "playing" | "unsupported">("idle");
  const contextRef = useRef<AudioContext | null>(null);

  const test = () => {
    type WithWebkit = typeof window & { webkitAudioContext?: typeof AudioContext };
    const Ctor =
      typeof window === "undefined"
        ? undefined
        : window.AudioContext ?? (window as WithWebkit).webkitAudioContext;

    if (!Ctor) {
      setState("unsupported");
      return;
    }

    // Created on the click, because a browser will not start audio otherwise.
    const context = (contextRef.current ??= new Ctor());
    void context.resume();

    const oscillator = context.createOscillator();
    const gain = context.createGain();

    // A quiet 440 Hz tone for a second, with the edges softened — a square
    // start and stop would click.
    oscillator.frequency.value = 440;
    gain.gain.setValueAtTime(0, context.currentTime);
    gain.gain.linearRampToValueAtTime(0.12, context.currentTime + 0.05);
    gain.gain.setValueAtTime(0.12, context.currentTime + 0.85);
    gain.gain.linearRampToValueAtTime(0, context.currentTime + 1);

    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 1);

    setState("playing");
    oscillator.addEventListener("ended", () => setState("idle"));
  };

  return (
    <div className="mt-6 rounded-site border border-line bg-tint p-4">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={test}
          disabled={state === "playing"}
          className="rounded-full border border-field bg-panel px-4 py-2 text-[13px] font-medium transition-colors hover:border-foreground/25 disabled:text-muted"
        >
          {state === "playing" ? "Playing a tone…" : "Test your speakers"}
        </button>
        <p className="text-[13px] text-muted">
          You should hear a short tone. If you do not, fix it now — each
          recording is played a fixed number of times and the clock does not
          stop.
        </p>
      </div>
      {state === "unsupported" && (
        <p className="mt-3 text-[13px] text-red-700">
          This browser cannot play the test tone. Check your sound another way
          before you start.
        </p>
      )}
    </div>
  );
}
