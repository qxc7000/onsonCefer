"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { showsSidebar } from "@/lib/admin/chrome";
import { Sidebar } from "./Sidebar";

/** Puts the super admin's sidebar beside the page, where it belongs. */
export function Shell({
  name,
  awaitingUpload,
  children,
}: {
  /** Null when nobody is signed in, or when a teacher is. */
  name: string | null;
  awaitingUpload: number;
  children: ReactNode;
}) {
  const path = usePathname();

  // Null covers the sign-in page and a teacher who wandered in; the path
  // check covers the screens that want the whole window.
  if (name === null || !showsSidebar(path)) return <>{children}</>;

  return (
    <div className="shell">
      <Sidebar name={name} awaitingUpload={awaitingUpload} />
      <main className="main">{children}</main>
    </div>
  );
}
