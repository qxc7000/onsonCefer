import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { faqItems } from "@/content/faq";

export const metadata: Metadata = {
  title: "FAQ — onsonCefer",
  description:
    "What onsonCefer is, how it marks your answers, and what the multilevel English exam looks like.",
};

/**
 * Reads the database, and papers change in the admin panel — rendered per
 * request so a publish shows up without a rebuild.
 */
export const dynamic = "force-dynamic";

export default async function FaqPage() {
  const items = await faqItems();

  return (
    <>
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-14">
        <h1 className="text-[32px] font-medium tracking-[-0.035em]">
          Questions
        </h1>

        <dl className="mt-9 space-y-3">
          {items.map((item) => (
            <div
              key={item.q}
              className="rounded-site border border-line bg-panel p-5"
            >
              <dt className="text-[16px] font-semibold">{item.q}</dt>
              <dd className="mt-2 text-[14.5px] leading-[1.6] text-muted">
                {item.a}
              </dd>
            </div>
          ))}
        </dl>

        <p className="mt-10 text-[12.5px] leading-6 text-muted">
          onsonCefer is an independent practice platform. It is not affiliated
          with the agency that administers the exam, and scores from these mock
          tests are not official results.
        </p>
      </main>
    </>
  );
}
