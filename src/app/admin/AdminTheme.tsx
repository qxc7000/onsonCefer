"use client";

import { useEffect } from "react";

/**
 * Keeps the admin palette on <html> for as long as you are inside /admin.
 *
 * This belongs to the layout, not to the shell. The layout stays mounted
 * across every admin route, so pages that draw their own chrome — the Reading
 * builder, the preview — keep the blue. Owning it in AdminShell meant any
 * page without the sidebar lost the theme and fell back to the public site's
 * palette the moment the shell unmounted.
 *
 * Counted rather than a plain add/remove. Mounted twice — which is exactly
 * what happened when a page rendered its own copy beside the layout's — an
 * unconditional cleanup had the first unmount strip the palette while the
 * other was still on screen, and the whole panel went white.
 */
let mounted = 0;

export function AdminTheme() {
  useEffect(() => {
    mounted += 1;
    document.documentElement.classList.add("admin");
    return () => {
      mounted -= 1;
      // Leaving /admin in the same tab must not keep the blue — but only
      // once nothing is left that wants it.
      if (mounted === 0) document.documentElement.classList.remove("admin");
    };
  }, []);

  return null;
}
