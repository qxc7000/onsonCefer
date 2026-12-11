import type { ReactNode } from "react";
import { AdminTheme } from "./AdminTheme";

/**
 * Everything under /admin.
 *
 * The super admin's sidebar is not here — it belongs to the (panel) route
 * group, so the editor, the importer and the sign-in page stay full screen.
 *
 * There used to be an inline script here that wrote the theme classes onto
 * <html> before the first paint, to stop a light-to-dark flash. There is no
 * dark any more — the palette is pinned light in globals.css — so the script
 * had nothing left to prevent, and the two classes it set were read by
 * nothing. It also tripped React: a <script> inside a client-rendered tree
 * is never executed, and Next says so on every navigation into a preview.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AdminTheme />
      {children}
    </>
  );
}
