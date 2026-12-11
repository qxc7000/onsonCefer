"use client";

import { FileText, List, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/lib/admin/actions";

/**
 * The super admin's three areas.
 *
 * Teachers never see this. Their queue is their navigation, and the sittings
 * list carries candidates' names and Telegram handles, which is exactly what
 * a teacher must not see.
 */

const ITEMS = [
  { href: "/admin/sittings", label: "Sittings", Icon: List },
  { href: "/admin/papers", label: "Papers", Icon: FileText },
  { href: "/admin/teachers", label: "Teachers", Icon: Users },
] as const;

export function Sidebar({
  name,
  /** Sittings still waiting on their Writing photos. Hidden at zero. */
  awaitingUpload,
}: {
  name: string;
  awaitingUpload: number;
}) {
  const path = usePathname();

  return (
    <aside className="side">
      <div className="brand">
        <span className="logo">oC</span>
        onsonCefer
      </div>

      {ITEMS.map(({ href, label, Icon }) => {
        // Whole segments, so /admin/papers/import does not light up Papers'
        // neighbour and /admin/papersomething lights up nothing.
        const active = path === href || path.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className="nav"
            aria-current={active ? "page" : undefined}
          >
            <Icon size={16} aria-hidden />
            {label}
            {/* A zero is not work to do, so it is not shown. */}
            {href === "/admin/sittings" && awaitingUpload > 0 && (
              <span className="ct" title="Writing photos needed">
                {awaitingUpload}
              </span>
            )}
          </Link>
        );
      })}

      <div className="who">
        <b>{name}</b>
        <span className="role sm muted">Super admin</span>
        <form action={signOut}>
          <button type="submit" className="btn gh sm" style={{ marginTop: 6 }}>
            Log out
          </button>
        </form>
      </div>
    </aside>
  );
}
