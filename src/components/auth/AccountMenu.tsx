"use client";

// The right side of the public header: "Log in" when signed out, the
// student's avatar with a small menu when signed in. Same on every public page.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ClipboardList, GraduationCap, LogOut, User } from "lucide-react";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { useReveal } from "@/components/ui/reveal";
import { useT } from "@/lib/i18n/client";

export type Account = { name: string; username: string | null; photoUrl: string | null };

export function Avatar({ account, size = 32 }: { account: Account; size?: number }) {
  if (account.photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- the student's Telegram photo, served by the app
      <img src={account.photoUrl} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover ring-1 ring-zinc-950/10" style={{ width: size, height: size }} />
    );
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-blue-600 font-semibold uppercase text-white"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {account.name.slice(0, 1)}
    </span>
  );
}

export function AccountMenu({
  account,
  logout,
  showTests = true,
  teacher = false,
}: {
  account: Account | null;
  /** Server action: clears the web session cookie. */
  logout: () => Promise<void>;
  showTests?: boolean;
  /** Adds the teacher area. Only the owner can make somebody a teacher. */
  teacher?: boolean;
}) {
  const t = useT();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const menu = useReveal(open);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!account) {
    return (
      <Link href={`/login?next=${encodeURIComponent(path || "/")}`} className={buttonClass("ghost", "sm")}>
        {t.nav.login}
      </Link>
    );
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full p-0.5 pr-2.5 outline-none ring-1 ring-zinc-950/10 transition-colors hover:bg-zinc-50 focus-visible:ring-[3px] focus-visible:ring-blue-500/40"
      >
        <Avatar account={account} size={28} />
        <span className="hidden max-w-[120px] truncate text-[13px] font-medium text-zinc-800 sm:inline">{account.name}</span>
      </button>

      {menu.rendered ? (
        <div
          role="menu"
          className="ui-pop absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl bg-white p-1 shadow-[0_12px_32px_-8px_rgb(15_23_42/0.2)] ring-1 ring-zinc-950/10"
          {...menu.props}
        >
          <div className="flex items-center gap-2.5 px-3 py-2.5">
            <Avatar account={account} size={32} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-zinc-950">{account.name}</p>
              {account.username ? <p className="truncate text-[12px] text-zinc-500">@{account.username}</p> : null}
            </div>
          </div>
          <div className="my-1 h-px bg-zinc-950/[0.06]" />
          <MenuLink href="/profile" icon={<User />} onPick={() => setOpen(false)}>
            {t.nav.profile}
          </MenuLink>
          {showTests ? (
            <MenuLink href="/tests" icon={<ClipboardList />} onPick={() => setOpen(false)}>
              {t.nav.myTests}
            </MenuLink>
          ) : null}
          {teacher ? (
            <MenuLink href="/teach" icon={<GraduationCap />} onPick={() => setOpen(false)}>
              {t.nav.teacher}
            </MenuLink>
          ) : null}
          <div className="my-1 h-px bg-zinc-950/[0.06]" />
          <form action={logout}>
            <button
              type="submit"
              role="menuitem"
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 [&_svg]:size-4 [&_svg]:text-zinc-400"
            >
              <LogOut />
              {t.nav.logout}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function MenuLink({ href, icon, children, onPick }: { href: string; icon: ReactNode; children: ReactNode; onPick: () => void }) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onPick}
      className={cx(
        "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 [&_svg]:size-4 [&_svg]:text-zinc-400",
      )}
    >
      {icon}
      {children}
    </Link>
  );
}
