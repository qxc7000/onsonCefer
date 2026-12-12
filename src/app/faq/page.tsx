import type { Metadata } from "next";
import { Send } from "lucide-react";
import { BookBar, SiteFooter, SiteHeader } from "@/components/site/chrome";
import { buttonClass } from "@/components/ui/button-styles";
import { faqItems } from "@/content/faq-items";
import { bookHref } from "@/content/site";

export const metadata: Metadata = {
  title: "FAQ — onsonCefer",
  description: "How the onsonCefer mock works: booking, logging in with Telegram, marking and results.",
};

export default function FaqPage() {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-14 sm:py-20">
        <p className="text-[13px] font-semibold text-blue-600">FAQ</p>
        <h1 className="mt-3 text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-zinc-950 sm:text-[38px]">
          Questions
        </h1>
        <dl className="mt-10 divide-y divide-zinc-950/[0.06] rounded-xl bg-white px-6 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
          {faqItems.map((item) => (
            <div key={item.q} className="py-5">
              <dt className="text-[15px] font-semibold text-zinc-950">{item.q}</dt>
              <dd className="mt-1.5 text-[15px] leading-relaxed text-zinc-600">{item.a}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-5 ring-1 ring-zinc-950/[0.08]">
          <p className="text-[15px] text-zinc-700">Something else? Ask us on Telegram.</p>
          <a href={bookHref} className={buttonClass("primary", "md")}>
            <Send />
            Write to us
          </a>
        </div>
      </main>
      <SiteFooter />
      <BookBar />
    </div>
  );
}
