"use client";

// A calm warning on phones and tablets: the tests work, but they are made for a
// computer (long texts beside questions, typing, a microphone). Dismissible,
// and remembered for this browser.
import { useEffect, useState } from "react";
import { Monitor, X } from "lucide-react";

const KEY = "cm-mobile-notice-dismissed";

export function MobileNotice() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const small = window.matchMedia("(max-width: 1023px)").matches;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(KEY) === "1";
    } catch {
      // storage can be blocked; then the notice simply shows again next time
    }
    // Reading the device once on mount; this is the setState the rule objects to.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if ((small || touch) && !dismissed) setShow(true);
  }, []);

  if (!show) return null;
  return (
    <div className="mb-6 flex items-start gap-3 rounded-xl bg-amber-50 px-4 py-3 text-[14px] text-amber-900 ring-1 ring-inset ring-amber-600/20">
      <Monitor className="mt-0.5 size-4 shrink-0" />
      <p className="flex-1 leading-relaxed">
        <b className="font-semibold">Best on a computer.</b> The tests work on a phone, but long texts, typing and recording are much
        easier on a laptop or desktop.
      </p>
      <button
        type="button"
        aria-label="Hide this message"
        onClick={() => {
          setShow(false);
          try {
            localStorage.setItem(KEY, "1");
          } catch {}
        }}
        className="-m-1 grid size-7 place-items-center rounded-md text-amber-800/70 hover:bg-amber-100 hover:text-amber-900"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
