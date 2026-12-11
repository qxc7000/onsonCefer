"use client";

import { useState } from "react";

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
export function useReveal(open: boolean): {
  /** Whether to render at all. True while opening, open, and closing. */
  rendered: boolean;
  props: {
    "data-state": "open" | "closed";
    onAnimationEnd: (event: React.AnimationEvent<HTMLElement>) => void;
  };
} {
  const [rendered, setRendered] = useState(open);

  // Adjusting state during render rather than in an effect: React supports
  // this for deriving state from props, and it re-renders before the browser
  // paints, so the element never appears in its finished position first.
  if (open && !rendered) setRendered(true);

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
