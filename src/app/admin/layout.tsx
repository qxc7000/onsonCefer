import type { ReactNode } from "react";
import { AdminTheme } from "./AdminTheme";

/**
 * Everything under /admin.
 *
 * The super admin's sidebar is not here — it belongs to the (panel) route
 * group, so the editor, the importer and the sign-in page stay full screen.
 *
 * What is here is the palette the editor is drawn in, applied before the
 * page paints. Doing it in React means the browser renders the light theme
 * first and swaps on hydration, which shows as a white flash on every
 * navigation.
 */
const APPLY_THEME = `
(function () {
  document.documentElement.classList.add("admin");
  try {
    var saved = localStorage.getItem("onsoncefer-admin-theme");
    var dark = saved
      ? saved === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (dark) document.documentElement.classList.add("admin-dark");
    if (localStorage.getItem("onsoncefer-admin-rail") === "1") {
      document.documentElement.classList.add("admin-rail");
    }
  } catch (e) {
    /* private browsing can refuse localStorage; the light theme is fine */
  }
})();
`;

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: APPLY_THEME }} />
      <AdminTheme />
      {children}
    </>
  );
}
