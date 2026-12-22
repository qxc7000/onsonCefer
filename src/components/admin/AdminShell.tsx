"use client";
// The work look's shell: a sidebar on a computer, a row of tabs on a phone.
//
// Everyone who *works* here is inside it — the owner in /admin and the
// teachers in /teach — because a flow that changes look halfway is two
// products wearing one name. What differs between them is the sidebar,
// which is handed in: the owner gets the panel and a Teaching group, a
// teacher gets only what they actually have.
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronsUpDown,
  ClipboardCheck,
  CreditCard,
  FileText,
  LayoutDashboard,
  LayoutList,
  LogOut,
  PenLine,
  Settings,
  UserRound,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Avatar, cn } from "./ui";

/**
 * Icons are named rather than passed.
 *
 * The sidebar is built in a server component and a React component is not
 * something a server component can hand across the boundary, so the
 * layouts send a name and this table turns it back into a picture.
 */
const ICONS = {
  today: LayoutDashboard,
  bookings: CreditCard,
  users: UserRound,
  teachers: Users,
  settings: Settings,
  sittings: LayoutList,
  papers: FileText,
  review: ClipboardCheck,
  mark: PenLine,
} as const;

export type NavIcon = keyof typeof ICONS;

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  /** Shown as an amber pill when above zero, and hidden when not. */
  count?: number;
  /** What the pill means, as a tooltip. */
  countTitle?: string;
};

export type NavGroup = {
  /** The small uppercase label above it. "Workspace", "Teaching". */
  title: string;
  items: NavItem[];
};

export function AdminShell({
  userName,
  roleLabel,
  groups,
  logoutAction,
  children,
}: {
  userName: string;
  /** Printed under the name: "Owner", "Writing teacher". */
  roleLabel: string;
  groups: NavGroup[];
  logoutAction: () => void | Promise<void>;
  children: ReactNode;
}) {
  const path = usePathname() ?? "";

  // On a phone the sidebar becomes a row of tabs, and six of them do not
  // fit: Settings and Papers sat off the right-hand edge with no way to
  // reach them. The row scrolls, and whichever tab you are on is brought
  // into view, so the one you are reading is never the one you cannot see.
  // Which item is "here": the longest href that matches, so /admin does
  // not light up while you are on /admin/bookings, and "Your work" does
  // not light up while you are in Review tests.
  const here = groups
    .flatMap((g) => g.items.map((i) => i.href))
    .filter((href) => path === href || path.startsWith(href + "/"))
    .sort((a, b) => b.length - a.length)[0];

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
            <div className="text-xs text-zinc-500">{roleLabel}</div>
          </div>
        </div>

        <nav
          ref={tabs}
          className="flex flex-col gap-0.5 max-md:min-w-0 max-md:flex-1 max-md:flex-row max-md:overflow-x-auto max-md:[scrollbar-width:none] max-md:[&::-webkit-scrollbar]:hidden"
        >
          {groups.map((group) => (
            <div key={group.title} className="contents">
              <div className="mb-1 mt-3 px-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400 first:mt-0 max-md:hidden">
                {group.title}
              </div>
              {group.items.map((item) => {
                const active = item.href === here;
                const Icon = ICONS[item.icon];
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
                    {item.count ? (
                      <span
                        className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-amber-100 px-1.5 text-[11px] font-semibold tabular-nums text-amber-800"
                        title={item.countTitle}
                      >
                        {item.count}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="flex-1 max-md:hidden" />
        <UserMenu name={userName} role={roleLabel} logoutAction={logoutAction} />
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
