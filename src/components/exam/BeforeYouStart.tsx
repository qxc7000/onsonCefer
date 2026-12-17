"use client";

// /tests/[id]/start: the last screen before a paid online test. Nothing is
// used until they tick "I'm ready" and press Start. `start` is a server action
// that stamps the attempt as started and redirects to /tests/[id]/sit.
import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, Clock, Headphones, Loader2, Mic, PenLine, Monitor } from "lucide-react";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { useT } from "@/lib/i18n/client";
import type { TestKind } from "@/lib/i18n/dict";

export function BeforeYouStart({
  test,
  start,
  sample = false,
}: {
  test: { id: string; kind: TestKind; title: string; minutes: number };
  start: () => Promise<void>;
  /** There is a free sample to try first. Shown because this is the last
   *  screen before a paid test is spent, and there are no refunds. */
  sample?: boolean;
}) {
  const t = useT();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const k = test.kind;
  const needs = [
    { show: true, icon: Monitor, text: t.start.needQuiet },
    { show: k === "full" || k === "listening", icon: Headphones, text: t.start.needHeadphones },
    { show: k === "full" || k === "speaking", icon: Mic, text: t.start.needMic },
    { show: k === "full" || k === "writing", icon: PenLine, text: t.start.needPaper },
  ].filter((n) => n.show);

  return (
    <div className="mx-auto max-w-xl">
      <p className="text-[13px] font-medium text-zinc-500">
        {t.kind[k]} · {test.title}
      </p>
      <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.02em] text-zinc-950">{t.start.title}</h1>

      <div className="mt-6 overflow-hidden rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
        <p className="flex items-center gap-3 border-b border-zinc-950/[0.06] px-5 py-4 text-[15px] text-zinc-800">
          <Clock className="size-5 shrink-0 text-blue-600" />
          {t.start.length(test.minutes)}
        </p>
        <div className="px-5 py-4">
          <p className="text-[13px] font-medium text-zinc-500">{t.start.need}</p>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {needs.map((n) => (
              <li key={n.text} className="flex items-center gap-3 rounded-lg bg-zinc-50 px-3 py-2.5 text-[14px] font-medium text-zinc-800 ring-1 ring-inset ring-zinc-950/[0.05]">
                <n.icon className="size-[18px] shrink-0 text-zinc-500" />
                {n.text}
              </li>
            ))}
          </ul>
        </div>
        <div className="border-t border-amber-600/15 bg-amber-50/70 px-5 py-4">
          <p className="flex gap-3 text-[14px] leading-relaxed text-amber-900">
            <AlertTriangle className="mt-0.5 size-[18px] shrink-0 text-amber-600" />
            <span>
              {t.start.counts} <b className="font-semibold">{t.start.noRefund}</b>
            </span>
          </p>
        </div>
      </div>

      <label className="mt-5 flex cursor-pointer items-center gap-3 rounded-xl bg-white p-4 ring-1 ring-zinc-950/10">
        <input type="checkbox" checked={ready} onChange={(e) => setReady(e.target.checked)} className="size-5 shrink-0 accent-blue-600" />
        <span className="text-[15px] font-medium text-zinc-900">{t.start.ready}</span>
      </label>

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={`/tests/${test.id}`} className={buttonClass("ghost", "lg")}>
          {t.start.notYet}
        </Link>
        {sample ? (
          <Link href="/sample" className={buttonClass("outline", "lg")}>
            {t.sample.cta}
          </Link>
        ) : null}
        <form
          action={async () => {
            setBusy(true);
            await start();
          }}
        >
          <button type="submit" disabled={!ready || busy} className={buttonClass("primary", "lg", cx("w-full min-w-40"))}>
            {busy ? <Loader2 className="animate-spin" /> : null}
            {t.start.start}
          </button>
        </form>
      </div>
    </div>
  );
}
