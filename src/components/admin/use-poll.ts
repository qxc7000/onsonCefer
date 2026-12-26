"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Keep a screen fresh while somebody is looking at it.
 *
 * A student who has just sent a screenshot is waiting on the other end
 * of this, and a new payment used to appear only when the owner thought
 * to reload. Polling stops while the tab is hidden, so a panel left open
 * overnight is not asking the server anything.
 */
export function usePoll(everyMs = 20_000, enabled = true): void {
  const router = useRouter();
  useEffect(() => {
    if (!enabled) return;
    const tick = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const id = setInterval(tick, everyMs);
    // Coming back to the tab is worth a look straight away.
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router, everyMs, enabled]);
}
