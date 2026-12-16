"use client";

import { useEffect, useRef, useState } from "react";

/**
 * One opening and closing animation for every popover, menu, dialog and
 * toast in the app — admin and centre alike.
 *
 * React removes a node the moment its condition goes false, which is why
 * things used to vanish rather than close. This keeps the node mounted
 * until its closing animation has actually finished, and nothing else: the
 * motion itself lives in globals.css, under .ui-pop, .ui-backdrop and
 * .ui-toast, so there is one place to change how the whole app moves.
 *
 * Usage:
 *
 *   const menu = useReveal(open);
 *   return menu.rendered ? <div className="pop ui-pop" {...menu.props}>…</div> : null;
 */

/**
 * How long to wait for a closing animation before giving up on it.
 *
 * Generously longer than the 120 ms the animations actually take. This is
 * not a timing knob; it is the answer to "what if animationend never
 * arrives at all". Some of the things this hook closes are `fixed inset-0`
 * backdrops, and one of those left mounted is a transparent sheet over the
 * whole page that swallows every click — a screen that looks fine and
 * responds to nothing. A tab that was in the background while the dialog
 * closed, an animation cancelled mid-flight, a browser that drops the
 * event: each is rare, each is invisible, and each needs a way out that
 * does not depend on the event that went missing.
 */
const GIVE_UP_MS = 1000;

export function useReveal(open: boolean): {
  /** Whether to render at all. True while opening, open, and closing. */
  rendered: boolean;
  props: {
    "data-state": "open" | "closed";
    onAnimationEnd: (event: React.AnimationEvent<HTMLElement>) => void;
  };
} {
  const [rendered, setRendered] = useState(open);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Adjusting state during render rather than in an effect: React supports
  // this for deriving state from props, and it re-renders before the browser
  // paints, so the element never appears in its finished position first.
  if (open && !rendered) setRendered(true);

  // The backstop. While something is closing, a timer runs; whichever of
  // the two gets there first unmounts it.
  useEffect(() => {
    if (open || !rendered) return;
    timer.current = setTimeout(() => setRendered(false), GIVE_UP_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [open, rendered]);

  return {
    rendered: rendered || open,
    props: {
      "data-state": open ? "open" : "closed",
      onAnimationEnd: (event) => {
        // Animations on children bubble. Only this element's own closing
        // animation should unmount it.
        if (event.target !== event.currentTarget) return;
        if (!open) setRendered(false);
      },
    },
  };
}
