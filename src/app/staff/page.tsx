import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, Send } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: "Staff sign in — CeferMock",
  // Nothing here is for a search engine.
  robots: { index: false, follow: false },
};

const card = "rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]";

/**
 * The one door for everybody who works here.
 *
 * "Staff sign in" in the footer used to go straight to the password form,
 * which is the owner's and nobody else's: a teacher following it found a
 * login they do not have. The two ways in are different enough — Telegram
 * for a teacher, a password for the owner — that the honest thing is to
 * ask which you are.
 */
export default async function StaffPage() {
  const t = await getT();
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-zinc-950 sm:text-[36px]">
          {t.site.staff.title}
        </h1>
        <p className="mt-3 text-[16px] leading-relaxed text-zinc-600">{t.site.staff.body}</p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className={cx(card, "flex flex-col p-6")}>
            <span className="grid size-9 place-items-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-inset ring-blue-600/10">
              <Send className="size-[18px]" />
            </span>
            <h2 className="mt-4 text-[17px] font-semibold tracking-[-0.01em] text-zinc-950">{t.site.staff.teacher}</h2>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-zinc-600">{t.site.staff.teacherBody}</p>
            <Link href="/login?next=%2Fteach" className={buttonClass("primary", "md", "mt-5 w-full")}>
              {t.site.staff.teacherCta}
            </Link>
          </div>

          <div className={cx(card, "flex flex-col p-6")}>
            <span className="grid size-9 place-items-center rounded-lg bg-zinc-100 text-zinc-600 ring-1 ring-inset ring-zinc-950/[0.06]">
              <KeyRound className="size-[18px]" />
            </span>
            <h2 className="mt-4 text-[17px] font-semibold tracking-[-0.01em] text-zinc-950">{t.site.staff.admin}</h2>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-zinc-600">{t.site.staff.adminBody}</p>
            <Link href="/admin/login" className={buttonClass("outline", "md", "mt-5 w-full")}>
              {t.site.staff.adminCta}
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
