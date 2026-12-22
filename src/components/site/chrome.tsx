// Header, footer and section headings for the public pages.
// Server components: no "use client". Same look as the panel and the centre:
// zinc neutrals, one blue, Geist. Every word a student reads comes from the
// dictionary — there are no English strings in this file.
import type { ReactNode } from "react";
import Link from "next/link";
import { logout } from "@/app/account-actions";
import { AccountMenu } from "@/components/auth/AccountMenu";
import { LanguageSwitch } from "@/components/i18n/Language";
import { buttonClass } from "@/components/ui/button-styles";
import { getAccount } from "@/lib/auth/web-session";
import { isTeacher } from "@/lib/teach/roles";
import { getT } from "@/lib/i18n/server";
import { Logo } from "./Logo";

export { Logo };

/**
 * The public header.
 *
 * Booking is a button here rather than a link in the nav, because booking
 * is the thing the site is for. It stays visible on a phone, where the
 * nav itself collapses.
 */
export async function SiteHeader() {
  const t = await getT();
  const account = await getAccount();
  const teacher = await isTeacher();

  const links = [
    { label: t.site.nav.exam, href: "/#exam" },
    { label: t.site.nav.how, href: "/#how" },
    { label: t.site.nav.results, href: "/#result" },
    { label: t.site.nav.faq, href: "/faq" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-950/[0.06] bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="CeferMock" className="rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-blue-500/40">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-md px-3 py-2 text-sm font-medium text-zinc-600 outline-none transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:ring-[3px] focus-visible:ring-blue-500/40"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex-1" />
        <LanguageSwitch className="max-sm:hidden" />
        <Link href="/book" className={buttonClass("primary", "sm")}>
          {t.nav.book}
        </Link>
        {/* On phones too: the only way to reach a profile or log out. */}
        <AccountMenu account={account} logout={logout} showTests teacher={teacher} />
      </div>
    </header>
  );
}

export async function SiteFooter() {
  const t = await getT();
  return (
    <footer className="border-t border-zinc-950/[0.06] bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-4 text-[13px] leading-relaxed text-zinc-500">{t.site.footer.about}</p>
          <LanguageSwitch className="mt-5 sm:hidden" />
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-12 gap-y-2.5 text-sm">
          <Link href="/#exam" className="text-zinc-600 hover:text-zinc-950">{t.site.footer.exam}</Link>
          <Link href="/book" className="text-zinc-600 hover:text-zinc-950">{t.site.footer.book}</Link>
          <Link href="/#how" className="text-zinc-600 hover:text-zinc-950">{t.site.footer.how}</Link>
          <Link href="/faq" className="text-zinc-600 hover:text-zinc-950">{t.site.footer.faq}</Link>
          <Link href="/#result" className="text-zinc-600 hover:text-zinc-950">{t.site.footer.results}</Link>
          <Link href="/staff" className="text-zinc-400 hover:text-zinc-950">{t.site.footer.staff}</Link>
        </nav>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-8 text-xs sm:px-6 text-zinc-400">© {new Date().getFullYear()} CeferMock</div>
    </footer>
  );
}

/** Small uppercase label above a section title. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-[13px] font-semibold tracking-[-0.005em] text-blue-600">{children}</p>;
}

export function SectionHead({
  eyebrow,
  title,
  text,
  center,
}: {
  eyebrow: string;
  title: string;
  text?: string;
  center?: boolean;
}) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-xl"}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-3 text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-zinc-950 sm:text-[38px]">{title}</h2>
      {text ? <p className="mt-4 text-[16px] leading-relaxed text-zinc-600">{text}</p> : null}
    </div>
  );
}
