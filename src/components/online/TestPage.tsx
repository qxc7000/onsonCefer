"use client";

// /tests/[id]: one test. Anyone can see what it is. The questions stay locked
// until the booking is paid and confirmed. The right-hand card always says
// exactly one next step.
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Building2, Check, Clock, Lock, MapPin, Send, XCircle } from "lucide-react";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { useLang, useT } from "@/lib/i18n/client";
import type { Dict, TestKind } from "@/lib/i18n/dict";
import { MULTILEVEL, shapeOf } from "@/lib/exam/spec";
import { longWhen } from "@/lib/i18n/dates";
import { MobileNotice } from "./MobileNotice";
import { KIND_ICON, type OnlineTestItem } from "./TestList";

export type PageState =
  | { kind: "guest" }
  | { kind: "none" }
  | { kind: "awaiting"; code: string }
  | { kind: "checking"; code: string }
  | { kind: "rejected"; code: string; reason: string }
  | { kind: "booked_online" }
  /** `when` is an ISO date-time. */
  | { kind: "booked_centre"; when: string; address: string }
  | { kind: "in_progress" }
  | { kind: "marking" }
  | { kind: "done"; resultHref: string };

const card = "rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]";

function Badge({ tone, children }: { tone: "amber" | "blue" | "red" | "zinc" | "dark"; children: ReactNode }) {
  const c = {
    amber: "bg-amber-50 text-amber-700 ring-amber-600/20",
    blue: "bg-blue-50 text-blue-600 ring-blue-600/15",
    red: "bg-red-50 text-red-600 ring-red-600/15",
    zinc: "bg-zinc-100 text-zinc-600 ring-zinc-950/5",
    dark: "bg-zinc-900 text-white ring-zinc-900",
  }[tone];
  return <span className={cx("grid size-10 place-items-center rounded-full ring-1 ring-inset [&_svg]:size-5", c)}>{children}</span>;
}

function Title({ children }: { children: ReactNode }) {
  return <p className="mt-4 text-[17px] font-semibold tracking-[-0.01em] text-zinc-950">{children}</p>;
}

/**
 * What a section is, in one line.
 *
 * Listening's play count and Writing's task count come from spec.ts
 * rather than the sentence, because spec.ts is the only place a count may
 * live — the same number written anywhere else is a bug waiting to
 * disagree with the exam.
 */
function about(t: Dict, kind: TestKind): string {
  const spec = MULTILEVEL;
  if (kind === "listening") return t.tests.about.listening(shapeOf(spec, "listening").audioPlays);
  if (kind === "writing") return t.tests.about.writing(shapeOf(spec, "writing").writingTasks?.length ?? 0);
  return t.tests.about[kind];
}

export function TestPage({ test, state }: { test: OnlineTestItem; state: PageState }) {
  const t = useT();
  const lang = useLang();
  const Icon = KIND_ICON[test.kind];
  const open = state.kind === "booked_online" || state.kind === "in_progress" || state.kind === "marking" || state.kind === "done";
  const bookHref = `/book?test=${test.id}`;

  return (
    <>
      <MobileNotice />
      <Link href="/tests" className="text-[13px] font-medium text-zinc-500 hover:text-zinc-900">
        ← {t.tests.back}
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div>
          <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-blue-50 px-2 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-600/15">
            <Icon className="size-3.5" />
            {t.kind[test.kind]}
          </span>
          <h1 className="mt-3 text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-zinc-950 sm:text-[36px]">{test.title}</h1>
          <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-zinc-600">{about(t, test.kind)}</p>

          <dl className={cx(card, "mt-6 grid grid-cols-3")}>
            {[
              [t.tests.size, t.tests.count(test.count, test.unit)],
              [t.tests.time, t.common.minutes(test.minutes)],
              [t.tests.price, t.common.price(test.price)],
            ].map(([k, v], i) => (
              <div key={k} className={cx("px-5 py-4", i > 0 && "border-l border-zinc-950/[0.06]")}>
                <dt className="text-[13px] text-zinc-500">{k}</dt>
                <dd className="mt-0.5 text-[15px] font-semibold tabular-nums text-zinc-950">{v}</dd>
              </div>
            ))}
          </dl>

          {!open ? (
            <div className={cx(card, "relative mt-6 overflow-hidden")} aria-hidden>
              <div className="space-y-3 p-6 blur-[6px]">
                <div className="mx-auto h-4 w-1/3 rounded bg-zinc-300" />
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="h-2.5 rounded bg-zinc-200" style={{ width: `${92 - ((i * 13) % 30)}%` }} />
                ))}
                <div className="grid grid-cols-2 gap-2 pt-2">
                  {Array.from({ length: 4 }, (_, i) => (
                    <div key={i} className="h-9 rounded-lg bg-zinc-100 ring-1 ring-zinc-950/10" />
                  ))}
                </div>
              </div>
              <div className="absolute inset-0 grid place-items-center bg-white/40">
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-[13px] font-medium text-zinc-700 shadow-[0_4px_16px_rgb(15_23_42/0.08)] ring-1 ring-zinc-950/10">
                  <Lock className="size-3.5" />
                  {t.tests.locked}
                </span>
              </div>
            </div>
          ) : null}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className={cx(card, "p-6")}>
            {state.kind === "guest" || state.kind === "none" ? (
              <>
                <p className="text-[13px] text-zinc-500">{t.tests.price}</p>
                <p className="mt-0.5 text-[28px] font-semibold tabular-nums tracking-[-0.02em] text-zinc-950">{t.common.price(test.price)}</p>
                {test.kind === "writing" || test.kind === "speaking" ? <p className="mt-1 text-[13px] text-zinc-500">{t.kind.harderNote}</p> : null}
                {test.kind === "full" ? <p className="mt-1 text-[13px] text-zinc-500">{t.kind.fullNote}</p> : null}
                <Link
                  href={state.kind === "guest" ? `/login?next=${encodeURIComponent(bookHref)}` : bookHref}
                  className={buttonClass("primary", "xl", "mt-5 w-full")}
                >
                  {t.tests.bookThis}
                  <ArrowRight />
                </Link>
                {state.kind === "guest" ? <p className="mt-3 text-center text-[13px] text-zinc-500">{t.book.loginFirst}</p> : null}
                <p className="mt-4 border-t border-zinc-950/[0.06] pt-4 text-[12px] text-zinc-500">{t.refund.short}</p>
              </>
            ) : state.kind === "awaiting" ? (
              <>
                <Badge tone="amber">
                  <Clock />
                </Badge>
                <Title>{t.status.awaiting}</Title>
                <Link href={`/book?code=${state.code}`} className={buttonClass("primary", "xl", "mt-5 w-full")}>
                  {t.status.continuePay}
                  <ArrowRight />
                </Link>
              </>
            ) : state.kind === "checking" ? (
              <>
                <Badge tone="amber">
                  <Clock />
                </Badge>
                <Title>⏳ {t.book.sentTitle}</Title>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-500">{t.book.sentBody}</p>
                <p className="mt-4 text-[13px] text-zinc-500">
                  {t.book.yourCode}: <span className="font-mono font-semibold text-zinc-900">{state.code}</span>
                </p>
              </>
            ) : state.kind === "rejected" ? (
              <>
                <Badge tone="red">
                  <XCircle />
                </Badge>
                <Title>{t.status.rejected}</Title>
                <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-inset ring-red-600/15">{t.status.rejectedWhy(state.reason)}</p>
                <Link href={`/book?code=${state.code}`} className={buttonClass("primary", "xl", "mt-5 w-full")}>
                  <Send />
                  {t.status.resend}
                </Link>
              </>
            ) : state.kind === "booked_online" ? (
              <>
                <Badge tone="blue">
                  <Check />
                </Badge>
                <Title>✅ {t.status.confirmed}</Title>
                <Link href={`/tests/${test.id}/start`} className={buttonClass("primary", "xl", "mt-5 w-full")}>
                  {t.status.start}
                  <ArrowRight />
                </Link>
              </>
            ) : state.kind === "booked_centre" ? (
              <>
                <Badge tone="blue">
                  <Building2 />
                </Badge>
                <Title>✅ {t.status.confirmed}</Title>
                <p className="mt-3 rounded-lg bg-blue-50/70 px-3.5 py-3 text-[15px] font-semibold text-blue-900 ring-1 ring-inset ring-blue-600/15">
                  {t.status.centreSeat(longWhen(state.when, lang))}
                </p>
                <p className="mt-3 text-[14px] text-zinc-600">{t.status.comeEarly}</p>
                <p className="mt-3 flex items-start gap-2 text-[13px] text-zinc-500">
                  <MapPin className="mt-0.5 size-4 shrink-0" />
                  {state.address}
                </p>
              </>
            ) : state.kind === "in_progress" ? (
              <>
                <Badge tone="blue">
                  <Clock />
                </Badge>
                <Title>{t.status.inProgress}</Title>
                <Link href={`/tests/${test.id}/sit`} className={buttonClass("primary", "xl", "mt-5 w-full")}>
                  {t.status.continue}
                  <ArrowRight />
                </Link>
              </>
            ) : state.kind === "marking" ? (
              <>
                <Badge tone="zinc">
                  <Clock />
                </Badge>
                <Title>{t.status.marking}</Title>
                <Link href="/profile" className={buttonClass("outline", "lg", "mt-5 w-full")}>
                  {t.nav.myTests}
                </Link>
              </>
            ) : (
              <>
                <Badge tone="dark">
                  <Check />
                </Badge>
                <Title>{t.status.done}</Title>
                <Link href={state.resultHref} className={buttonClass("primary", "xl", "mt-5 w-full")}>
                  {t.status.seeResult}
                  <ArrowRight />
                </Link>
              </>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
