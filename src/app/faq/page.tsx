import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { buttonClass } from "@/components/ui/button-styles";
import { getT } from "@/lib/i18n/server";
import { botLink } from "@/lib/telegram/link";

export const metadata: Metadata = {
  title: "FAQ — CeferMock",
  description: "How the CeferMock mock works: booking, paying, logging in with Telegram, marking and results.",
};

export default async function FaqPage() {
  const t = await getT();
  const ask = botLink("help");
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        {/* No eyebrow: it said "Questions" directly above a heading that
            says "Questions". */}
        <h1 className="text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-zinc-950 sm:text-[36px]">
          {t.site.faq.title}
        </h1>
        <dl className="mt-10 divide-y divide-zinc-950/[0.06] rounded-xl bg-white px-6 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
          {t.site.faq.items.map((item) => (
            <div key={item.q} className="py-5">
              <dt className="text-[15px] font-semibold text-zinc-950">{item.q}</dt>
              <dd className="mt-1.5 text-[15px] leading-relaxed text-zinc-600">{item.a}</dd>
            </div>
          ))}
        </dl>
        {/* The box asks "something else?", so its button has to be the way to
            ask — not the way to buy. It opens the bot on Help, where the
            "Write to us" button sends the next message to the owner. */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-5 ring-1 ring-zinc-950/[0.08]">
          <p className="text-[15px] text-zinc-700">{t.site.faq.askTitle}</p>
          {ask ? (
            <a href={ask} target="_blank" rel="noopener" className={buttonClass("primary", "md")}>
              {t.site.faq.ask}
            </a>
          ) : (
            <Link href="/book" className={buttonClass("primary", "md")}>
              {t.nav.book}
            </Link>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
