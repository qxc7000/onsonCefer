"use client";

import { useEffect } from "react";

/**
 * Keeps the admin palette on <html> for as long as you are inside /admin.
 *
 * This belongs to the layout, not to the shell. The layout stays mounted
 * across every admin route, so pages that draw their own chrome — the Reading
 * builder, the preview — keep the blue. Owning it in AdminShell meant any
 * page without the sidebar lost the theme and fell back to the public site's
 * green the moment the shell unmounted.
 */
export function AdminTheme() {
  useEffect(() => {
    document.documentElement.classList.add("admin");
    // Leaving /admin in the same tab must not keep the blue.
    return () => document.documentElement.classList.remove("admin");
  }, []);

  return null;
}
