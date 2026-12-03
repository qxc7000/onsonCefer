import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/lib/admin/actions";

/**
 * The admin frame: a fixed sidebar and a content column. Only sections that
 * exist are listed — there is no users page because there are no users, and no
 * analytics page because attempts are not recorded.
 */

type NavItem = { href: string; label: string; hint: string };

const NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", hint: "What exists and what is missing" },
  { href: "/admin/papers", label: "Papers", hint: "Edit, check and publish" },
  { href: "/admin/import", label: "Paste a paper", hint: "Add one from plain text" },
  { href: "/admin/media", label: "Audio and images", hint: "Recordings and charts" },
  { href: "/admin/submissions", label: "Submissions", hint: "What candidates handed in" },
];

export function AdminShell({
  current,
  children,
}: {
  /** Which nav item to mark as the current page. */
  current: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-col lg:flex-row">
      <aside className="shrink-0 border-b border-line bg-tint lg:min-h-screen lg:w-60 lg:border-r lg:border-b-0">
        <div className="flex h-full flex-col gap-6 p-5 lg:sticky lg:top-0">
          <div>
            <Link
              href="/admin"
              className="text-[17px] font-semibold tracking-[-0.03em]"
            >
              onsonCefer
            </Link>
            <p className="mt-0.5 text-[11.5px] font-semibold tracking-[0.08em] text-muted uppercase">
              Admin
            </p>
          </div>

          <nav aria-label="Admin sections" className="flex flex-col gap-1">
            {NAV.map((item) => {
              const active = item.href === current;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-3 py-2 transition-colors ${
                    active
                      ? "bg-panel shadow-[0_1px_2px_rgba(12,14,19,0.06)]"
                      : "hover:bg-panel/70"
                  }`}
                >
                  <span className="block text-[14px] font-medium">
                    {item.label}
                  </span>
                  <span className="mt-0.5 block text-[12px] leading-5 text-muted">
                    {item.hint}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto flex flex-col gap-2 border-t border-line pt-4 text-[13px]">
            <Link href="/" className="text-muted hover:text-foreground">
              View the site →
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                className="text-muted transition-colors hover:text-foreground"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
