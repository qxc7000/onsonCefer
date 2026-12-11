import type { ReactNode } from "react";
import { Shell } from "@/components/admin/Shell";
import { currentStaff } from "@/lib/admin/auth";
import { awaitingWritingUpload } from "@/lib/admin/sittings";
import { AdminTheme } from "./AdminTheme";

/**
 * Applies the stored admin theme before the page paints.
 *
 * Doing this in React means the browser renders the light theme first and
 * swaps on hydration, which shows as a white flash on every navigation. The
 * script is tiny, runs synchronously in <head>, and the shell then reads the
 * class back rather than deciding for itself.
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

export default async function AdminLayout({ children }: { children: ReactNode }) {
  // Null on the sign-in page, and for a teacher who wandered in — neither
  // gets the sidebar. The middleware has already turned the teacher away by
  // the time any of this renders; this only decides what is drawn.
  const staff = await currentStaff();
  const name = staff?.role === "SUPERADMIN" ? staff.name : null;

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: APPLY_THEME }} />
      <AdminTheme />
      <Shell name={name} awaitingUpload={await awaitingWritingUpload()}>
        {children}
      </Shell>
    </>
  );
}
