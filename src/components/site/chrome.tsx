// Header, footer, logo and the phone booking bar for the public pages.
// Server components: no "use client". Same look as the panel and the centre:
// zinc neutrals, one blue, Geist.
import type { ReactNode } from "react";
import Link from "next/link";
import { Send } from "lucide-react";
import { buttonClass } from "@/components/ui/button-styles";
import { bookHref } from "@/content/site";

export function Logo({ sub }: { sub?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-lg bg-zinc-950 text-[11px] font-bold tracking-tight text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15)]">
        oC
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-[-0.01em] text-zinc-950">onsonCefer</span>
        {sub ? <span className="block text-xs text-zinc-500">{sub}</span> : null}
      </span>
    </span>
  );
}

const links = [
  { label: "The exam", href: "/#exam" },
  { label: "How it works", href: "/#how" },
  { label: "Results", href: "/#result" },
  { label: "FAQ", href: "/faq" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-950/[0.06] bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-6">
        <Link href="/" aria-label="onsonCefer, home" className="rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-blue-500/40">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-0.5 md:flex">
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
        <Link href="/faq" className={buttonClass("ghost", "sm", "md:hidden")}>
          FAQ
        </Link>
        <a href={bookHref} className={buttonClass("primary", "sm", "max-md:hidden")}>
          <Send />
          Book on Telegram
        </a>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-zinc-950/[0.06] bg-white pb-24 md:pb-0">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-10 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-4 text-[13px] leading-relaxed text-zinc-500">
            Independent mock exams in the Multilevel format. Not affiliated with the agency that runs the exam. Mock
            scores are not official results.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-12 gap-y-2.5 text-sm">
          <Link href="/#exam" className="text-zinc-600 hover:text-zinc-950">The exam</Link>
          <a href={bookHref} className="text-zinc-600 hover:text-zinc-950">Book a seat</a>
          <Link href="/#how" className="text-zinc-600 hover:text-zinc-950">How it works</Link>
          <Link href="/faq" className="text-zinc-600 hover:text-zinc-950">FAQ</Link>
          <Link href="/#result" className="text-zinc-600 hover:text-zinc-950">Results</Link>
          <Link href="/admin/login" className="text-zinc-400 hover:text-zinc-950">Staff sign in</Link>
        </nav>
      </div>
      <div className="mx-auto max-w-6xl px-6 pb-8 text-xs text-zinc-400">© {new Date().getFullYear()} onsonCefer</div>
    </footer>
  );
}

/** Phones only: booking is always one tap away. */
export function BookBar() {
  return (
    <div className="fixed inset-x-4 bottom-4 z-50 md:hidden">
      <a href={bookHref} className={buttonClass("primary", "xl", "w-full rounded-xl shadow-[0_12px_28px_-8px_rgb(37_99_235/0.55)]")}>
        <Send />
        Book on Telegram
      </a>
    </div>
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
