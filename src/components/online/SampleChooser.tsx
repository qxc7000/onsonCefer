"use client";

// The four short samples, one per section. Anyone may sit any of them.
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { useT } from "@/lib/i18n/client";
import type { TestKind } from "@/lib/i18n/dict";
import { KIND_ICON } from "./TestList";
import type { SampleItem } from "@/lib/booking/sample";

const card = "rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]";

export function SampleChooser({ items }: { items: SampleItem[] }) {
  const t = useT();

  return (
    <>
      <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-[12px] font-semibold text-blue-700 ring-1 ring-inset ring-blue-600/15">
        {t.sample.badge}
      </span>
      <h1 className="mt-3 text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-zinc-950">
        {t.sample.title}
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-zinc-600">{t.sample.intro}</p>
      <p className="mt-2 text-[13px] text-zinc-500">{t.sample.note}</p>

      <ul className="mt-8 grid gap-3 sm:grid-cols-2">
        {items.map((item) => {
          const kind = item.skill as TestKind;
          const Icon = KIND_ICON[kind];
          return (
            <li key={item.id} className={cx(card, "flex items-center gap-4 p-5")}>
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-inset ring-blue-600/10">
                <Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-zinc-950">{t.kind[kind]}</p>
                <p className="truncate text-[13px] text-zinc-500">{item.title}</p>
              </div>
              <Link href={`/sample/${item.id}`} className={buttonClass("outline", "sm")}>
                {t.sample.start}
                <ArrowRight />
              </Link>
            </li>
          );
        })}
      </ul>

      <div className={cx(card, "mt-6 p-6 text-center")}>
        <p className="text-[15px] font-medium text-zinc-900">{t.sample.doneBody}</p>
        <Link href="/book" className={buttonClass("primary", "md", "mt-4")}>
          {t.sample.bookNow}
          <ArrowRight />
        </Link>
      </div>
    </>
  );
}
