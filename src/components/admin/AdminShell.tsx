"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  BookOpenText,
  ChevronDown,
  ClipboardList,
  FileAudio,
  LayoutDashboard,
  Moon,
  PanelLeft,
  Sun,
  Users,
} from "lucide-react";
import { signOut } from "@/lib/admin/actions";

/**
 * The admin frame: a sidebar that collapses to a rail, a top bar that says
 * where you are, and the page itself.
 *
 * Only sections that exist are listed. There is no users page because there
 * are no student accounts yet, and no analytics page because attempts are not
 * recorded — inventing either would be a menu item that lies.
 */

type Item = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  /** Shown but not yet built, so the menu does not promise what it cannot do. */
  soon?: boolean;
  /** The exams this section opens into. One entry per exam we support. */
  children?: { href: string; label: string }[];
  /** Other routes that belong to this item, so they keep it lit and open. */
  owns?: string[];
};

const NAV: Item[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  {
    href: "/admin/tests",
    label: "Tests",
    icon: BookOpenText,
    // Tests itself goes nowhere — clicking it only opens the list of exams.
    // Nothing loads until you pick one, so there is no flash of a page you
    // did not ask for. Adding a third exam is one line here.
    children: [
      { href: "/admin/tests/multilevel", label: "Multilevel" },
      { href: "/admin/tests/ielts-academic", label: "IELTS" },
    ],
    // Editing a paper, or sitting on an exam's page, is still inside Tests.
    owns: ["/admin/tests", "/admin/papers"],
  },
  { href: "/admin/media", label: "Audio and images", icon: FileAudio },
  { href: "/admin/submissions", label: "Submissions", icon: ClipboardList },
  { href: "/admin/graders", label: "Graders", icon: Users, soon: true },
];

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Whether a route belongs to a nav item — its own page, one of its children,
 * or a tree it owns, like a paper being edited belonging to Tests.
 *
 * The owned trees are listed rather than inferred from the href, because
 * every admin route starts with /admin and Dashboard would otherwise claim
 * all of them.
 */
function covers(item: Item, current: string): boolean {
  if (item.href === current) return true;
  if (item.children?.some((child) => child.href === current)) return true;
  return (item.owns ?? []).some(
    (path) => current === path || current.startsWith(`${path}/`),
  );
}

export function AdminShell({
  current,
  children,
}: {
  /** Which nav item to mark as the current page. */
  current: string;
  children: ReactNode;
}) {
  // The layout's script has already applied the stored theme to <html>, so
  // the state is read from there rather than decided here. That keeps the
  // first paint correct and avoids a white flash on every navigation.
  const [rail, setRail] = useState(() =>
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("admin-rail"),
  );
  const [dark, setDark] = useState(() =>
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("admin-dark"),
  );

  // Which group is expanded. Starts open if you are already inside it, so
  // the exam you are editing is visible without a click.
  const [open, setOpen] = useState<string | null>(() => {
    const inside = NAV.find((item) => item.children && covers(item, current));
    return inside?.href ?? null;
  });

  const choose = (next: boolean) => {
    setDark(next);
    document.documentElement.classList.toggle("admin-dark", next);
    try {
      localStorage.setItem("onsoncefer-admin-theme", next ? "dark" : "light");
    } catch {
      /* private browsing refuses storage; the choice just will not persist */
    }
  };

  const squeeze = (next: boolean) => {
    setRail(next);
    document.documentElement.classList.toggle("admin-rail", next);
    try {
      localStorage.setItem("onsoncefer-admin-rail", next ? "1" : "0");
    } catch {
      /* as above */
    }
  };

  // Admin / Tests / Multilevel, so the header says where you are even two
  // levels down. Falls back to the first item rather than going blank.
  const trail = (() => {
    for (const item of NAV) {
      const child = item.children?.find((c) => c.href === current);
      if (child) return [item.label, child.label];
      if (covers(item, current)) return [item.label];
    }
    return [NAV[0].label];
  })();

  return (
    <div className="flex min-h-screen bg-background">
      <motion.aside
        aria-label="Admin sections"
        initial={false}
        animate={{ width: rail ? 72 : 244 }}
        transition={{ duration: 0.3, ease: EASE }}
        className="sticky top-0 hidden h-screen shrink-0 flex-col gap-1.5 overflow-hidden border-r border-line bg-panel px-3 py-[18px] lg:flex"
      >
        <div className={`mb-3 flex h-10 items-center gap-2.5 ${rail ? "justify-center" : "px-2"}`}>
          <span
            className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-accent text-[13px] font-bold text-accent-ink"
            style={{ boxShadow: "0 6px 16px -6px color-mix(in oklab, var(--accent) 70%, transparent)" }}
          >
            oC
          </span>
          {!rail && (
            <span className="truncate text-[15.5px] font-semibold tracking-[-0.02em]">
              onsonCefer
            </span>
          )}
        </div>

        <nav className="flex flex-1 flex-col gap-0.5">
          {NAV.map((item) => {
            // A child route keeps its parent lit, so "Tests" stays highlighted
            // while you are inside Multilevel.
            const active = item.href === current;
            const inside = covers(item, current);
            const Icon = item.icon;
            // A group's row is a toggle, not a link: it opens the list of
            // exams and loads nothing. Only picking an exam navigates.
            const group = Boolean(item.children);
            const expanded = open === item.href;

            const face = (
              <>
                {active && (
                  <span className="absolute inset-0 rounded-[13px] bg-[var(--soft2)]" />
                )}
                <Icon
                  size={17.5}
                  strokeWidth={1.8}
                  className={`relative shrink-0 ${inside ? "text-accent" : ""}`}
                  aria-hidden
                />
                {!rail && (
                  <span className={`relative truncate text-[14px] ${inside ? "text-[var(--on-soft)]" : ""}`}>
                    {item.label}
                  </span>
                )}
                {!rail && item.soon && (
                  <span className="relative ml-auto rounded-full border border-line px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.04em] text-muted uppercase">
                    soon
                  </span>
                )}
                {!rail && group && (
                  <ChevronDown
                    size={14}
                    className={`relative ml-auto shrink-0 text-muted transition-transform duration-200 ${
                      expanded ? "rotate-180" : ""
                    }`}
                    aria-hidden
                  />
                )}
              </>
            );

            const rowClass = `group relative flex h-10 w-full items-center gap-3 rounded-[13px] text-left transition-colors ${
              rail ? "justify-center px-0" : "px-3"
            } ${
              inside
                ? "font-semibold"
                : item.soon
                  ? "cursor-default text-muted/55"
                  : "text-muted hover:bg-[var(--well)] hover:text-foreground"
            }`;

            return (
            <div key={item.href}>
              {group ? (
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : item.href)}
                  aria-expanded={expanded}
                  title={rail ? item.label : undefined}
                  className={rowClass}
                >
                  {face}
                </button>
              ) : (
                <Link
                  href={item.soon ? "#" : item.href}
                  aria-current={active ? "page" : undefined}
                  aria-disabled={item.soon}
                  title={rail ? item.label : undefined}
                  onClick={(e) => item.soon && e.preventDefault()}
                  className={rowClass}
                >
                  {face}
                </Link>
              )}

              {!rail && item.children && expanded && (
                <div className="overflow-hidden">
                  <div className="mt-0.5 flex flex-col gap-0.5">
                    {item.children.map((child) => {
                      const on = current === child.href;
                      return (
                        <Link
                          key={child.href}
                          href={child.href}
                          aria-current={on ? "page" : undefined}
                          className={`relative flex h-9 items-center rounded-[10px] pr-3 pl-[42px] text-[13.5px] transition-colors ${
                            on
                              ? "bg-tint font-semibold text-foreground"
                              : "text-muted hover:bg-[var(--well)] hover:text-foreground"
                          }`}
                        >
                          <span
                            aria-hidden
                            className="absolute top-[-2px] bottom-[-2px] left-[21px] w-px bg-line"
                          />
                          <span className="truncate">{child.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            );
          })}
        </nav>

        <div className={`flex items-center gap-2 border-t border-line pt-3 ${rail ? "flex-col" : "justify-between px-1"}`}>
          <Link
            href="/"
            className="text-[12.5px] text-muted transition-colors hover:text-foreground"
            title="View the site"
          >
            {rail ? "↗" : "View the site →"}
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              className="text-[12.5px] text-muted transition-colors hover:text-foreground"
            >
              {rail ? "⎋" : "Sign out"}
            </button>
          </form>
        </div>
      </motion.aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-3 bg-background/85 px-4 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            onClick={() => squeeze(!rail)}
            aria-pressed={rail}
            aria-label={rail ? "Expand the sidebar" : "Collapse the sidebar"}
            className="hidden h-9 w-9 place-items-center rounded-[9px] text-muted transition-colors hover:bg-[var(--well)] hover:text-foreground lg:grid"
          >
            <PanelLeft size={17} aria-hidden />
          </button>

          <div className="flex min-w-0 items-center gap-2 text-[13.5px]">
            <span className="hidden text-muted sm:inline">Admin</span>
            <span className="hidden text-muted/50 sm:inline" aria-hidden>
              /
            </span>
            <span className="truncate font-semibold">{trail.join(" / ")}</span>
          </div>

          <button
            type="button"
            onClick={() => choose(!dark)}
            aria-label={dark ? "Switch to the light theme" : "Switch to the dark theme"}
            className="ml-auto grid h-9 w-9 place-items-center rounded-lg text-muted transition-colors hover:bg-[var(--well)] hover:text-foreground"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={String(dark)}
                initial={{ y: 5, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -5, opacity: 0 }}
                transition={{ duration: 0.22, ease: EASE }}
                className="grid"
              >
                {dark ? <Sun size={17} aria-hidden /> : <Moon size={17} aria-hidden />}
              </motion.span>
            </AnimatePresence>
          </button>
        </header>

        {/* Phone and tablet: the sidebar becomes a strip along the bottom. */}
        <nav
          aria-label="Admin sections"
          className="sticky top-16 z-10 flex gap-1 overflow-x-auto border-b border-line bg-panel px-3 py-2 lg:hidden"
        >
          {NAV.filter((n) => !n.soon).map((item) => {
            const active = covers(item, current);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-line bg-panel text-muted"
                }`}
              >
                <Icon size={14} aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="min-w-0 flex-1">
          {children}
        </div>
      </div>
    </div>
  );
}
