"use client";

// /tests: every test, open for anyone to look at. Booking opens the questions.
import Link from "next/link";
import { BookOpen, ChevronRight, Headphones, Layers, Mic, PenLine } from "lucide-react";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { useT } from "@/lib/i18n/client";
import type { Dict, TestKind } from "@/lib/i18n/dict";
import type { SizeUnit } from "@/lib/exam/spec";
import { MobileNotice } from "./MobileNotice";

/** Where this student stands with one test. "none" for visitors and tests not booked. */
export type TestStatus = "none" | "awaiting" | "checking" | "rejected" | "booked" | "in_progress" | "marking" | "done";

export type OnlineTestItem = {
  id: string;
  kind: TestKind;
  /** The mock's name, "Mock 1". The section is `kind`, shown separately. */
  title: string;
  /** "5 parts · 35 questions", as pairs from spec.ts. */
  size: [number, SizeUnit][];
  minutes: number;
  price: number;
  status: TestStatus;
};

const ICON: Record<TestKind, typeof Headphones> = {
  full: Layers,
  listening: Headphones,
  reading: BookOpen,
  writing: PenLine,
  speaking: Mic,
};

const card = "rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]";

export function StatusChip({ status }: { status: TestStatus }) {
  const t = useT();
  if (status === "none") return null;
  const map: Record<Exclude<TestStatus, "none">, [string, string]> = {
    awaiting: [t.status.awaiting, "bg-amber-50 text-amber-800 ring-amber-600/20"],
    checking: [t.status.checking, "bg-amber-50 text-amber-800 ring-amber-600/20"],
    rejected: [t.status.rejected, "bg-red-50 text-red-700 ring-red-600/15"],
    booked: [t.status.confirmed, "bg-blue-50 text-blue-700 ring-blue-600/15"],
    in_progress: [t.status.inProgress, "bg-blue-50 text-blue-700 ring-blue-600/15"],
    marking: [t.status.marking, "bg-zinc-100 text-zinc-700 ring-zinc-950/5"],
    done: [t.status.done, "bg-zinc-900 text-white ring-zinc-900"],
  };
  const [label, tone] = map[status];
  return <span className={cx("inline-flex h-6 items-center whitespace-nowrap rounded-md px-2 text-xs font-medium ring-1 ring-inset", tone)}>{label}</span>;
}

/** "5 parts · 35 questions". One place, so no page invents its own. */
export function sizeText(t: Dict, size: [number, SizeUnit][]) {
  return size.map(([n, unit]) => t.tests.count(n, unit)).join(" · ");
}

function note(t: Dict, kind: TestKind) {
  return kind === "full" ? t.tests.allFour : kind === "writing" ? t.tests.onPaper : kind === "speaking" ? t.tests.recorded : t.tests.resultNow;
}

function Row({ x }: { x: OnlineTestItem }) {
  const t = useT();
  return (
    <li>
      <Link href={`/tests/${x.id}`} className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-zinc-50">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium text-zinc-950">{x.title}</p>
          <p className="text-[13px] tabular-nums text-zinc-500">
            {sizeText(t, x.size)} · {t.common.minutes(x.minutes)}
          </p>
        </div>
        {x.status === "none" ? (
          <span className="text-[14px] font-semibold tabular-nums text-zinc-950">{t.common.price(x.price)}</span>
        ) : (
          <StatusChip status={x.status} />
        )}
        <ChevronRight className="size-4 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-500" />
      </Link>
    </li>
  );
}

export function TestList({ tests }: { tests: OnlineTestItem[] }) {
  const t = useT();
  const full = tests.filter((x) => x.kind === "full");
  const kinds: Exclude<TestKind, "full">[] = ["listening", "reading", "writing", "speaking"];
  return (
    <>
      <MobileNotice />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-zinc-950 sm:text-[38px]">{t.tests.title}</h1>
          <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-zinc-600">{t.tests.intro}</p>
        </div>
        <Link href="/book" className={buttonClass("primary", "lg")}>
          {t.nav.book}
        </Link>
      </div>

      {full.length ? (
        <section className={cx(card, "mt-10 overflow-hidden")}>
          <Head kind="full" title={t.kind.full} sub={t.kind.fullNote} />
          <ul className="divide-y divide-zinc-950/[0.06]">
            {full.map((x) => (
              <Row key={x.id} x={x} />
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {kinds.map((k) => {
          const list = tests.filter((x) => x.kind === k);
          return (
            <section key={k} className={cx(card, "flex flex-col overflow-hidden")}>
              <Head kind={k} title={t.kind[k]} sub={note(t, k)} />
              {list.length ? (
                <ul className="divide-y divide-zinc-950/[0.06]">
                  {list.map((x) => (
                    <Row key={x.id} x={x} />
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-6 text-sm text-zinc-500">{t.tests.noneYet}</p>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

function Head({ kind, title, sub }: { kind: TestKind; title: string; sub: string }) {
  const Icon = ICON[kind];
  return (
    <div className="flex items-center gap-3 border-b border-zinc-950/[0.06] px-5 py-4">
      <span
        className={cx(
          "grid size-9 place-items-center rounded-lg ring-1 ring-inset",
          kind === "full" ? "bg-blue-600 text-white ring-blue-700/50" : "bg-blue-50 text-blue-600 ring-blue-600/10",
        )}
      >
        <Icon className="size-[18px]" />
      </span>
      <div>
        <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-zinc-950">{title}</h2>
        <p className="text-[13px] text-zinc-500">{sub}</p>
      </div>
    </div>
  );
}

export { ICON as KIND_ICON };
