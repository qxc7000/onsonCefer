"use client";
// Super admin layout: sidebar (Sittings, Papers, Teachers) + main area.
// Teachers do not use this shell; their MarkingView carries its own queue column.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, List, LogOut, Users } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./ui";

const NAV = [
  { href: "/admin/sittings", label: "Sittings", icon: List, countKey: "photos" as const },
  { href: "/admin/papers", label: "Papers", icon: FileText },
  { href: "/admin/teachers", label: "Teachers", icon: Users },
];

export function AdminShell({
  userName,
  photosNeeded,
  logoutAction,
  children,
}: {
  userName: string;
  /** Sittings still waiting for Writing photos. Hidden when 0. */
  photosNeeded: number;
  logoutAction: () => void | Promise<void>;
  children: ReactNode;
}) {
  const path = usePathname() ?? "";
  return (
    <div className="flex min-h-screen bg-white text-zinc-900 antialiased max-md:flex-col">
      <aside className="sticky top-0 flex h-screen w-[220px] shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 p-3 max-md:static max-md:h-auto max-md:w-full max-md:flex-row max-md:items-center max-md:gap-2 max-md:overflow-x-auto max-md:border-r-0 max-md:border-b">
        <div className="mb-4 flex items-center gap-2 px-1.5 pt-1 font-semibold max-md:mb-0 max-md:pt-0">
          <span className="grid h-[26px] w-[26px] place-items-center rounded-md bg-zinc-900 text-[11px] font-bold text-white">oC</span>
          <span className="max-md:hidden">onsonCefer</span>
        </div>
        <nav className="flex flex-col gap-0.5 max-md:flex-row">
          {NAV.map((item) => {
            const active = path === item.href || path.startsWith(item.href + "/");
            const Icon = item.icon;
            const count = item.countKey === "photos" ? photosNeeded : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center gap-2 whitespace-nowrap rounded-md border px-2.5 text-sm font-medium transition-colors",
                  active
                    ? "border-zinc-200 bg-white text-zinc-900 shadow-sm"
                    : "border-transparent text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900",
                )}
              >
                <Icon size={16} strokeWidth={2} />
                {item.label}
                {count > 0 ? (
                  <span className="ml-auto rounded-full bg-amber-100 px-1.5 text-[11px] font-semibold text-amber-700" title="Sittings waiting for Writing photos">
                    {count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
        <div className="flex-1" />
        <div className="flex items-center gap-2 border-t border-zinc-200 px-1.5 pt-3 max-md:ml-auto max-md:border-t-0 max-md:pt-0">
          <div className="min-w-0 flex-1 max-md:hidden">
            <div className="truncate text-[13px] font-medium">{userName}</div>
            <div className="text-xs text-zinc-500">Super admin</div>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              title="Log out"
              aria-label="Log out"
              className="grid h-8 w-8 place-items-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            >
              <LogOut size={16} />
            </button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-6 max-md:p-4">{children}</main>
    </div>
  );
}
