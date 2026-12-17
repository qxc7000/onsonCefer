"use client";

// "Try a free sample", wherever somebody might still be deciding.
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { useT } from "@/lib/i18n/client";

export function SampleCta({ className, compact }: { className?: string; compact?: boolean }) {
  const t = useT();

  if (compact) {
    return (
      <Link href="/sample" className={cx(buttonClass("outline", "md"), className)}>
        {t.sample.cta}
      </Link>
    );
  }

  return (
    <div
      className={cx(
        "flex flex-wrap items-center gap-4 rounded-xl bg-white p-5 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]",
        className,
      )}
    >
      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[12px] font-semibold text-blue-700 ring-1 ring-inset ring-blue-600/15">
        {t.sample.badge}
      </span>
      <p className="min-w-0 flex-1 text-[15px] text-zinc-700">{t.sample.intro}</p>
      <Link href="/sample" className={buttonClass("primary", "md")}>
        {t.sample.cta}
        <ArrowRight />
      </Link>
    </div>
  );
}
