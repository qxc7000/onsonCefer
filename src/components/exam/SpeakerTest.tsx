"use client";

import { useRef, useState } from "react";
import { Volume2 } from "lucide-react";

/**
 * Lets the candidate confirm they can hear before the clock starts.
 *
 * It plays a generated tone rather than a clip of the paper's own audio — a
 * sample taken from the recording would give part of the test away.
 * Same behaviour as before; restyled.
 */
export function SpeakerTest() {
  const [state, setState] = useState<"idle" | "playing" | "unsupported">("idle");
  const contextRef = useRef<AudioContext | null>(null);

  const test = () => {
    type WithWebkit = typeof window & { webkitAudioContext?: typeof AudioContext };
    const Ctor = typeof window === "undefined" ? undefined : window.AudioContext ?? (window as WithWebkit).webkitAudioContext;
    if (!Ctor) {
      setState("unsupported");
      return;
    }
    // Created on the click, because a browser will not start audio otherwise.
    const context = (contextRef.current ??= new Ctor());
    void context.resume();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    // A quiet 440 Hz tone for a second, with the edges softened.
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
    <div className="mb-4 flex items-center gap-3 rounded-xl bg-zinc-50 p-3 ring-1 ring-inset ring-zinc-950/[0.06]">
      <button
        type="button"
        onClick={test}
        disabled={state === "playing"}
        className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-white px-3 text-sm font-medium text-zinc-900 shadow-[0_1px_2px_rgb(15_23_42/0.05)] ring-1 ring-zinc-950/10 transition-colors hover:bg-zinc-50 disabled:text-zinc-400"
      >
        <Volume2 className="size-4" />
        {state === "playing" ? "Playing…" : "Test headphones"}
      </button>
      <p className="text-[13px] leading-snug text-zinc-500">
        {state === "unsupported"
          ? "This browser can't play the test tone. Tell the desk before you start."
          : "You should hear a short tone. If not, tell the desk now — the recordings can't be replayed."}
      </p>
    </div>
  );
}
