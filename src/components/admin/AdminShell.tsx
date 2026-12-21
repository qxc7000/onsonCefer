"use client";
// Super admin layout: shadcn-style sidebar (Sittings, Papers, Teachers) + main area.
// Teachers do not use this shell; MarkingView carries its own queue column.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronsUpDown, CreditCard, FileText, LayoutList, LogOut, Settings, UserRound, Users } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Avatar, cn } from "./ui";

/**
 * Money first.
 *
 * Bookings is at the top because it is the only page with somebody
 * waiting on the other end of it: a student who has paid and is watching
 * their phone. Everything else can wait a day.
 */
const NAV = [
  { href: "/admin/bookings", label: "Bookings", icon: CreditCard, countKey: "toCheck" as const },
  { href: "/admin/users", label: "Users", icon: UserRound },
  { href: "/admin/teachers", label: "Teachers", icon: Users },
  { href: "/admin/settings", label: "Settings", icon: Settings },
  { href: "/admin/sittings", label: "Sittings", icon: LayoutList, countKey: "photos" as const },
  { href: "/admin/papers", label: "Papers", icon: FileText },
];

export function AdminShell({
  userName,
  photosNeeded,
  toCheck = 0,
  logoutAction,
  children,
}: {
  userName: string;
  /** Sittings still waiting for Writing photos. Hidden when 0. */
  photosNeeded: number;
  /** Payments waiting to be looked at. Hidden when 0. */
  toCheck?: number;
  logoutAction: () => void | Promise<void>;
  children: ReactNode;
}) {
  const path = usePathname() ?? "";

  // On a phone the sidebar becomes a row of tabs, and six of them do not
  // fit: Settings and Papers sat off the right-hand edge with no way to
  // reach them. The row scrolls, and whichever tab you are on is brought
  // into view, so the one you are reading is never the one you cannot see.
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const here = tabs.current?.querySelector('[aria-current="page"]');
    here?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [path]);

  return (
    <div className="flex min-h-screen bg-zinc-50/60 font-sans text-zinc-900 antialiased max-md:flex-col">
      <aside className="sticky top-0 flex h-screen w-[248px] shrink-0 flex-col bg-zinc-50 px-3 pb-3 pt-4 max-md:static max-md:h-auto max-md:w-full max-md:flex-row max-md:items-center max-md:gap-2 max-md:border-b max-md:border-zinc-200 max-md:py-2">
        <div className="mb-5 flex items-center gap-2.5 px-2 max-md:mb-0 max-md:shrink-0 max-md:px-0">
          <span className="grid size-8 place-items-center rounded-lg bg-zinc-950 text-[11px] font-bold tracking-tight text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15)]">
            CM
          </span>
          <div className="leading-tight max-md:hidden">
            <div className="text-sm font-semibold">CeferMock</div>
            <div className="text-xs text-zinc-500">Mock centre</div>
          </div>
        </div>

        <div className="mb-1 px-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400 max-md:hidden">Workspace</div>
        <nav
          ref={tabs}
          className="flex flex-col gap-0.5 max-md:min-w-0 max-md:flex-1 max-md:flex-row max-md:overflow-x-auto max-md:[scrollbar-width:none] max-md:[&::-webkit-scrollbar]:hidden"
        >
          {NAV.map((item) => {
            const active = path === item.href || path.startsWith(item.href + "/");
            const Icon = item.icon;
            const count = item.countKey === "photos" ? photosNeeded : item.countKey === "toCheck" ? toCheck : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex h-9 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/40",
                  active
                    ? "bg-white text-zinc-950 shadow-[0_1px_2px_rgb(15_23_42/0.06)] ring-1 ring-zinc-950/[0.08]"
                    : "text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-950",
                )}
              >
                <Icon className={cn("size-4", active ? "text-zinc-900" : "text-zinc-400 group-hover:text-zinc-600")} />
                {item.label}
                {count > 0 ? (
                  <span
                    className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-amber-100 px-1.5 text-[11px] font-semibold tabular-nums text-amber-800"
                    title={item.countKey === "toCheck" ? "Payments waiting to be checked" : "Sittings waiting for Writing photos"}
                  >
                    {count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex-1 max-md:hidden" />
        <UserMenu name={userName} role="Super admin" logoutAction={logoutAction} />
      </aside>

      <main className="min-w-0 flex-1 p-2 pl-0 max-md:p-0">
        <div className="min-h-full rounded-xl bg-white px-8 py-7 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.06] max-md:rounded-none max-md:px-4 max-md:py-5 max-md:ring-0">
          {children}
        </div>
      </main>
    </div>
  );
}

/** Avatar button with a small menu holding Log out. Used by the shell and the teacher screen. */
export function UserMenu({ name, role, logoutAction }: { name: string; role: string; logoutAction: () => void | Promise<void> }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative max-md:ml-auto max-md:shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left outline-none transition-colors hover:bg-zinc-200/50 focus-visible:ring-2 focus-visible:ring-blue-500/40"
      >
        <Avatar name={name} />
        <span className="min-w-0 flex-1 leading-tight max-md:hidden">
          <span className="block truncate text-sm font-medium">{name}</span>
          <span className="block text-xs text-zinc-500">{role}</span>
        </span>
        <ChevronsUpDown className="size-4 text-zinc-400 max-md:hidden" />
      </button>
      {open ? (
        <div className="absolute bottom-full left-0 z-30 mb-2 w-full min-w-[200px] rounded-xl bg-white p-1 shadow-[0_8px_30px_rgb(15_23_42/0.12)] ring-1 ring-zinc-950/10 max-md:bottom-auto max-md:left-auto max-md:right-0 max-md:top-full max-md:mt-2">
          <div className="px-2.5 py-2 text-xs text-zinc-500">Signed in as <span className="font-medium text-zinc-900">{name}</span></div>
          <div className="my-1 h-px bg-zinc-100" />
          <form action={logoutAction}>
            <button type="submit" className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950">
              <LogOut className="size-4 text-zinc-400" />
              Log out
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
