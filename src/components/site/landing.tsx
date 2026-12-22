// The landing page sections. Server components, no client JS.
// Every number here is a fact of the exam format or the centre's own process.
// The two product pictures (the centre screen and the Telegram result) are
// drawn from the real screens and marked "Example".
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Headphones, MapPin, Mic, PenLine, Send } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { SampleCta } from "@/components/online/SampleCta";
import { hasFreeSample } from "@/lib/booking/sample";
import { getSettings } from "@/lib/booking/settings";
import { MULTILEVEL, sectionSize, type SkillId } from "@/lib/exam/spec";
import { getT } from "@/lib/i18n/server";
import type { TestKind } from "@/lib/i18n/dict";
import { Logo, SectionHead } from "./chrome";
import { Reveal } from "./reveal";
import { ChatScene, ExamScene, PayScene, ResultScene } from "./steps";
import "./site-motion.css";

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

const card = "rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]";
const wrap = "mx-auto max-w-6xl px-4 sm:px-6";

/* ---------------------------------------------------------------- hero */

export async function Hero() {
  const t = await getT();
  const sample = await hasFreeSample();
  return (
    <section className="relative overflow-hidden border-b border-zinc-950/[0.06]">
      {/* faint grid, fading out downwards */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgb(9_9_11/0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgb(9_9_11/0.045)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
      />
      <div className={cx(wrap, "relative grid items-center gap-16 pb-24 pt-14 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:pb-28 lg:pt-24")}>
        <div>
          <p style={d(0)} className="hero-in inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[13px] font-medium text-zinc-600 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/10">
            <span className="size-1.5 rounded-full bg-blue-600" />
            {t.site.hero.badge}
          </p>
          <h1 style={d(80)} className="hero-in mt-6 max-w-xl text-[40px] font-semibold leading-[1.04] tracking-[-0.035em] text-zinc-950 sm:text-[58px]">
            {t.site.hero.title}
          </h1>
          <p style={d(160)} className="hero-in mt-5 max-w-lg text-[17px] leading-relaxed text-zinc-600">
            {t.site.hero.body}
          </p>
          <div style={d(240)} className="hero-in mt-8 flex flex-wrap gap-3">
            <Link href="/book" className={buttonClass("primary", "xl")}>
              {t.site.hero.book}
              <ArrowRight />
            </Link>
            <a href="#how" className={buttonClass("outline", "xl")}>
              {t.site.hero.how}
            </a>
            {sample ? <SampleCta compact className="h-11 px-5 text-[15px]" /> : null}
          </div>
          <dl style={d(320)} className="hero-in mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-zinc-950/[0.08] pt-6">
            {[
              ["4", t.site.hero.statSections],
              ["0–75", t.site.hero.statScore],
              ["B1–C1", t.site.hero.statLevel],
            ].map(([v, l]) => (
              <div key={l}>
                <dt className="sr-only">{l}</dt>
                <dd className="text-[22px] font-semibold tracking-[-0.02em] text-zinc-950 tabular-nums">{v}</dd>
                <dd className="mt-0.5 text-[13px] leading-snug text-zinc-500">{l}</dd>
              </div>
            ))}
          </dl>
        </div>

        <HeroVisual />
      </div>
    </section>
  );
}

/**
 * The centre PC as it really is now: the tickets screen.
 *
 * It used to draw a "which mock are you taking today?" menu, which was
 * true of an older build and of nothing since. A student at the centre
 * is shown the sections they have paid for, one of them already done,
 * and a Start button — so that is what the picture shows.
 */
async function HeroVisual() {
  const t = await getT();
  const sections = [
    { icon: Headphones, name: "Listening", note: t.common.minutes(45), done: true },
    { icon: BookOpen, name: "Reading", note: t.common.minutes(60), on: true },
    { icon: PenLine, name: "Writing", note: t.site.exam.onPaper },
    { icon: Mic, name: "Speaking", note: t.tests.count(8, "questions") },
  ];
  return (
    <div className="relative mx-auto w-full max-w-[470px] pb-40">
      {/* the centre screen */}
      <div style={d(200)} className={cx(card, "hero-pop overflow-hidden shadow-[0_1px_2px_rgb(15_23_42/0.04),0_30px_60px_-20px_rgb(15_23_42/0.18)]")}>
        <div className="flex items-center justify-between border-b border-zinc-950/[0.06] px-5 py-3.5">
          <Logo sub={t.site.hero.centreTitle} />
          <span className="text-xs font-medium text-zinc-400">{t.site.hero.notYou}</span>
        </div>
        <div className="px-5 pb-6 pt-5">
          <p className="text-xl font-semibold tracking-[-0.02em] text-zinc-950">{t.site.hero.hi("Aziz")}</p>
          <p className="mt-0.5 text-sm text-zinc-500">{t.site.hero.today}</p>
          <p className="mt-4 text-[11px] font-medium text-zinc-400">
            {t.kind.full} · Mock 1
          </p>
          <div className="mt-2 space-y-2">
            {sections.map((s) => (
              <div
                key={s.name}
                className={cx(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5",
                  s.on ? "bg-blue-50/60 ring-2 ring-blue-600" : "ring-1 ring-zinc-950/10",
                  s.done && "opacity-60",
                )}
              >
                <s.icon className={cx("size-4 shrink-0", s.on ? "text-blue-600" : "text-zinc-400")} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-zinc-900">{s.name}</span>
                  <span className="block text-[11px] text-zinc-500">{s.note}</span>
                </span>
                {s.done ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500">
                    <CheckCircle2 className="size-3.5" />
                    {t.site.hero.done}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
          <div className={buttonClass("primary", "lg", "mt-4 w-full")}>{t.site.hero.start}</div>
        </div>
      </div>

      {/* the Telegram message */}
      <div style={d(700)} className="hero-pop absolute bottom-0 -left-2 w-[250px] rotate-[-2.5deg] sm:-left-10">
        <TelegramResult />
      </div>
    </div>
  );
}

async function TelegramResult() {
  const t = await getT();
  const rows = [
    ["Listening", 58],
    ["Reading", 60],
    ["Writing", 52],
    ["Speaking", 54],
  ] as const;
  return (
    <div className="rounded-2xl rounded-bl-md bg-white p-4 shadow-[0_1px_2px_rgb(15_23_42/0.06),0_20px_40px_-12px_rgb(15_23_42/0.25)] ring-1 ring-zinc-950/[0.08]">
      <div className="flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-full bg-blue-600 text-white">
          <Send className="size-3.5" />
        </span>
        <span className="flex-1 text-[13px] font-semibold text-zinc-950">{t.site.hero.bot}</span>
        <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">{t.site.result.example}</span>
      </div>
      <p className="mt-3 text-[13px] font-medium text-zinc-900">{t.site.result.ready}</p>
      <dl className="mt-2 space-y-1 text-[13px]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between">
            <dt className="text-zinc-500">{k}</dt>
            <dd className="font-medium tabular-nums text-zinc-900">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-2.5 flex items-center justify-between border-t border-zinc-950/[0.06] pt-2.5">
        <span className="text-[13px] text-zinc-500">{t.site.result.level}</span>
        <span className="text-lg font-semibold tracking-[-0.02em] text-zinc-950">B2</span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- the exam */

type Row = [key: "parts" | "questions" | "tasks" | "where" | "time", value: string];

/**
 * The facts of the format. Every count comes from spec.ts — the one place
 * a part or question count may live — so the four cards here and the
 * catalogue cannot drift apart, which is exactly what they had done:
 * Speaking read "parts 1.1, 1.2, 2, 3 · questions 8" here and "8 parts"
 * on /tests.
 */
function sectionRows(skill: SkillId, where: Row): Row[] {
  const size = sectionSize(MULTILEVEL, skill);
  return [...size.map(([n, unit]) => [unit, String(n)] as Row), where];
}

const SECTIONS: { icon: typeof Headphones; name: string; rows: Row[]; marked: "computer" | "teacher" }[] = [
  {
    icon: Headphones,
    name: "Listening",
    rows: sectionRows("listening", ["where", "computer"]),
    marked: "computer",
  },
  {
    icon: BookOpen,
    name: "Reading",
    rows: sectionRows("reading", ["time", "60"]),
    marked: "computer",
  },
  {
    icon: PenLine,
    name: "Writing",
    rows: sectionRows("writing", ["where", "paper"]),
    marked: "teacher",
  },
  {
    icon: Mic,
    name: "Speaking",
    rows: sectionRows("speaking", ["where", "recorded"]),
    marked: "teacher",
  },
];

export async function Exam() {
  const t = await getT();
  // The three values that are words rather than numbers.
  const value = (row: Row) =>
    row[1] === "computer" ? t.site.exam.computer
    : row[1] === "paper" ? t.site.exam.onPaper
    : row[1] === "recorded" ? t.site.exam.onComputer
    : row[0] === "time" ? t.common.minutes(Number(row[1]))
    : row[1];

  return (
    <section id="exam" className="scroll-mt-16 border-b border-zinc-950/[0.06] bg-zinc-50/70 py-20 sm:py-28">
      <div className={wrap}>
        <Reveal>
          <SectionHead eyebrow={t.site.exam.eyebrow} title={t.site.exam.title} text={t.site.exam.body} />
        </Reveal>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SECTIONS.map((sec, i) => (
            <Reveal key={sec.name} delay={i * 80} className={cx(card, "flex flex-col p-5")}>
              <span className="grid size-9 place-items-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-inset ring-blue-600/10">
                <sec.icon className="size-[18px]" />
              </span>
              <h3 className="mt-4 text-[17px] font-semibold tracking-[-0.01em] text-zinc-950">{sec.name}</h3>
              <dl className="mt-3 flex-1 divide-y divide-zinc-950/[0.06] text-sm">
                {sec.rows.map((row) => (
                  <div key={row[0]} className="flex justify-between gap-4 py-2">
                    <dt className="text-zinc-500">{t.site.exam[row[0]]}</dt>
                    <dd className="text-right font-medium text-zinc-900">{value(row)}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-[13px] text-zinc-500">
                {sec.marked === "computer" ? t.site.exam.markedByComputer : t.site.exam.markedByTeacher}
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- how it works */

export async function How() {
  const t = await getT();
  const settings = await getSettings();
  const steps = [
    { title: t.site.how.step1, text: t.site.how.step1body },
    { title: t.site.how.step2, text: t.site.how.step2body },
    { title: t.site.how.step3, text: t.site.how.step3body },
    { title: t.site.how.step4, text: t.site.how.step4body },
  ];

  // Step 1 draws the bot's own question and its first three buttons, with
  // the real prices. Step 2 draws the payment step. Steps 3 and 4 are
  // pictures of things that have not changed.
  const scenes = [
    <ChatScene
      key="book"
      ask={t.book.pickTest}
      options={(["full", "listening", "reading"] as const).map((k, i) => ({
        label: `${t.kind[k]} · ${t.common.price(settings.prices[k])}`,
        picked: i === 0,
      }))}
    />,
    <PayScene key="pay" copy={t.common.copy} waiting={t.status.checking} />,
    <ExamScene key="sit" />,
    <ResultScene key="result" />,
  ];

  return (
    <section id="how" className="scroll-mt-16 border-b border-zinc-950/[0.06] py-20 sm:py-28">
      <div className={wrap}>
        <Reveal>
          <SectionHead eyebrow={t.site.how.eyebrow} title={t.site.how.title} />
        </Reveal>
        <ol className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => {
            return (
              <Reveal as="li" key={step.title} delay={i * 90} className={cx(card, "flex flex-col p-2.5")}>
                {scenes[i]}
                <div className="px-2.5 pb-2.5 pt-4">
                  <span className="text-[13px] font-medium tabular-nums text-blue-600">{t.site.booking.step(i + 1)}</span>
                  <h3 className="mt-1 text-[17px] font-semibold tracking-[-0.01em] text-zinc-950">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{step.text}</p>
                </div>
              </Reveal>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- result */

const LEVELS = [
  ["C1", "65–75"],
  ["B2", "51–64"],
  ["B1", "38–50"],
];

export async function Result() {
  const t = await getT();
  const rows = [
    ["Listening", 58],
    ["Reading", 60],
    ["Writing", 52],
    ["Speaking", 54],
  ] as const;
  return (
    <section id="result" className="scroll-mt-16 border-b border-zinc-950/[0.06] bg-zinc-50/70 py-20 sm:py-28">
      <div className={cx(wrap, "grid items-center gap-14 lg:grid-cols-2")}>
        <Reveal>
          <SectionHead
            eyebrow={t.site.result.eyebrow}
            title={t.site.result.title}
            text={t.site.result.body}
          />
          <dl className={cx(card, "mt-8 max-w-sm divide-y divide-zinc-950/[0.06] px-5")}>
            {LEVELS.map(([l, r]) => (
              <div key={l} className="flex items-center justify-between py-3 text-sm">
                <dt className="font-semibold text-zinc-950">{l}</dt>
                <dd className="tabular-nums text-zinc-600">{r}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-zinc-500">{t.site.how.step4body}</p>
        </Reveal>

        <Reveal delay={120} className={cx(card, "mx-auto w-full max-w-md p-6 shadow-[0_1px_2px_rgb(15_23_42/0.04),0_30px_60px_-24px_rgb(15_23_42/0.18)]")}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[15px] font-semibold text-zinc-950">{t.site.result.ready}</p>
              <p className="mt-0.5 text-[13px] text-zinc-500">Aziz Karimov · {t.kind.full}</p>
            </div>
            <span className="rounded-md bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-500">{t.site.result.example}</span>
          </div>
          <div className="mt-6 space-y-4">
            {rows.map(([k, v], i) => (
              <div key={k}>
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-600">{k}</span>
                  <span className="font-medium tabular-nums text-zinc-950">
                    {v}
                    <span className="text-zinc-400"> / 75</span>
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-zinc-100">
                  <div
                    className="fill-on-reveal h-full rounded-full bg-blue-600"
                    style={{ width: `${(v / 75) * 100}%`, ["--bd" as string]: `${i * 120}ms` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 flex items-end justify-between border-t border-zinc-950/[0.06] pt-5">
            <div>
              <p className="text-[13px] text-zinc-500">{t.site.result.average}</p>
              <p className="text-lg font-semibold tabular-nums text-zinc-950">56</p>
            </div>
            <div className="text-right">
              <p className="text-[13px] text-zinc-500">{t.site.result.level}</p>
              <p className="text-[34px] font-semibold leading-none tracking-[-0.03em] text-zinc-950">B2</p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- book */

function InfoRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-3.5">
      <span className="mt-0.5 text-zinc-400 [&_svg]:size-4">{icon}</span>
      <div className="min-w-0">
        <dt className="text-[13px] text-zinc-500">{label}</dt>
        <dd className="mt-0.5 text-[15px] font-medium text-zinc-950">{children}</dd>
      </div>
    </div>
  );
}

export async function Book() {
  const t = await getT();
  const settings = await getSettings();
  // The full mock first: it is the thing most people want and the best
  // value, and burying it under four section prices hides that.
  const order: TestKind[] = ["full", "listening", "reading", "writing", "speaking"];

  return (
    <section id="book" className="scroll-mt-16 py-20 sm:py-28">
      <div className={wrap}>
        <Reveal className={cx(card, "grid overflow-hidden lg:grid-cols-[1.25fr_1fr]")}>
          <div className="p-7 sm:p-10">
            <SectionHead eyebrow={t.site.booking.eyebrow} title={t.site.booking.title} text={t.site.booking.body} />

            <div className="mt-8 flex items-start gap-3 rounded-xl bg-blue-50/70 p-4 ring-1 ring-inset ring-blue-600/15">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-blue-600" />
              <p className="text-[14px] leading-relaxed text-zinc-700">
                <b className="font-semibold text-zinc-950">{t.site.booking.recommended}:</b> {t.site.booking.centreWhy}
              </p>
            </div>

            {/* One primary button, with the questions link beside it as a
                secondary. It used to float on its own under the card,
                centred, belonging to nothing. */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/book" className={buttonClass("primary", "xl")}>
                {t.site.booking.cta}
                <ArrowRight />
              </Link>
              <Link href="/faq" className={buttonClass("outline", "xl")}>
                {t.site.faq.title}
              </Link>
            </div>
            <p className="mt-4 text-[13px] leading-relaxed text-zinc-500">{t.site.booking.noRefund}</p>
          </div>

          <div className="border-t border-zinc-950/[0.06] bg-zinc-50/70 p-7 sm:p-10 lg:border-l lg:border-t-0">
            <dl className="divide-y divide-zinc-950/[0.06]">
              <InfoRow icon={<MapPin />} label={t.book.address}>
                {settings.address}
              </InfoRow>
            </dl>
            <div className="mt-6 rounded-lg bg-white p-4 ring-1 ring-zinc-950/[0.08]">
              <p className="text-[13px] font-medium text-zinc-500">{t.site.booking.eyebrow}</p>
              <dl className="mt-2 space-y-2">
                {order.map((kind) => (
                  <div key={kind} className="flex items-baseline justify-between gap-4 text-sm">
                    <dt className="text-zinc-700">{t.kind[kind]}</dt>
                    <dd className="font-semibold tabular-nums text-zinc-950">{t.common.price(settings.prices[kind])}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
