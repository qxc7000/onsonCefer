// The landing page sections. Server components, no client JS.
// Every number here is a fact of the exam format or the centre's own process.
// The two product pictures (the centre screen and the Telegram result) are
// drawn from the real screens and marked "Example".
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Clock, Headphones, MapPin, Mic, PenLine, Phone, Send } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { bookHref, site, telegramLabel } from "@/content/site";
import { Logo, SectionHead } from "./chrome";
import { Reveal } from "./reveal";
import { ChatScene, ExamScene, QrScene, ResultScene } from "./steps";
import "./site-motion.css";

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

const card = "rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]";
const wrap = "mx-auto max-w-6xl px-6";

/* ---------------------------------------------------------------- hero */

export function Hero() {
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
            Multilevel CEFR mock exam
          </p>
          <h1 style={d(80)} className="hero-in mt-6 max-w-xl text-[40px] font-semibold leading-[1.04] tracking-[-0.035em] text-zinc-950 sm:text-[58px]">
            Sit the Multilevel before the real one.
          </h1>
          <p style={d(160)} className="hero-in mt-5 max-w-lg text-[17px] leading-relaxed text-zinc-600">
            A full mock {site.city ? `at our centre in ${site.city}` : "at our centre"}, with the same parts and timing as
            the real exam. Your scores and level come to your Telegram.
          </p>
          <div style={d(240)} className="hero-in mt-8 flex flex-wrap gap-3">
            <a href={bookHref} className={buttonClass("primary", "xl")}>
              <Send />
              Book on Telegram
            </a>
            <a href="#how" className={buttonClass("outline", "xl")}>
              How it works
              <ArrowRight />
            </a>
          </div>
          <dl style={d(320)} className="hero-in mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-zinc-950/[0.08] pt-6">
            {[
              ["4", "sections, in exam order"],
              ["0–75", "score for each section"],
              ["B1–C1", "your level"],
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

function HeroVisual() {
  const sections = [
    { icon: Headphones, name: "Listening", note: "35 questions" },
    { icon: BookOpen, name: "Reading", note: "60 minutes", on: true },
    { icon: PenLine, name: "Writing", note: "On paper" },
    { icon: Mic, name: "Speaking", note: "8 questions" },
  ];
  return (
    <div className="relative mx-auto w-full max-w-[470px] pb-40">
      {/* the centre screen */}
      <div style={d(200)} className={cx(card, "hero-pop overflow-hidden shadow-[0_1px_2px_rgb(15_23_42/0.04),0_30px_60px_-20px_rgb(15_23_42/0.18)]")}>
        <div className="flex items-center justify-between border-b border-zinc-950/[0.06] px-5 py-3.5">
          <Logo sub="Mock exam centre" />
          <span className="text-xs font-medium text-zinc-400">Not you? Log out</span>
        </div>
        <div className="px-5 pb-6 pt-5">
          <p className="text-xl font-semibold tracking-[-0.02em] text-zinc-950">Hi, Aziz</p>
          <p className="mt-0.5 text-sm text-zinc-500">Which mock are you taking today?</p>
          <div className="mt-4 flex items-center gap-3 rounded-lg px-3 py-2.5 ring-1 ring-zinc-950/10">
            <CheckCircle2 className="size-4 text-zinc-400" />
            <span className="flex-1">
              <span className="block text-sm font-medium text-zinc-900">Full mock</span>
              <span className="block text-xs text-zinc-500">All four sections</span>
            </span>
            <span className="size-4 rounded-full ring-1 ring-zinc-950/15" />
          </div>
          <p className="my-3 text-center text-[10px] font-semibold tracking-[0.12em] text-zinc-400">OR ONE SECTION</p>
          <div className="grid grid-cols-2 gap-2">
            {sections.map((s) => (
              <div
                key={s.name}
                className={cx(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2.5",
                  s.on ? "bg-blue-50/60 ring-2 ring-blue-600" : "ring-1 ring-zinc-950/10",
                )}
              >
                <s.icon className={cx("size-4", s.on ? "text-blue-600" : "text-zinc-400")} />
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-zinc-900">{s.name}</span>
                  <span className="block text-[11px] text-zinc-500">{s.note}</span>
                </span>
              </div>
            ))}
          </div>
          <div className={buttonClass("primary", "lg", "mt-4 w-full")}>Start</div>
        </div>
      </div>

      {/* the Telegram message */}
      <div style={d(700)} className="hero-pop absolute bottom-0 -left-2 w-[250px] rotate-[-2.5deg] sm:-left-10">
        <TelegramResult />
      </div>
    </div>
  );
}

function TelegramResult() {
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
        <span className="flex-1 text-[13px] font-semibold text-zinc-950">onsonCefer bot</span>
        <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">Example</span>
      </div>
      <p className="mt-3 text-[13px] font-medium text-zinc-900">Your mock result is ready.</p>
      <dl className="mt-2 space-y-1 text-[13px]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between">
            <dt className="text-zinc-500">{k}</dt>
            <dd className="font-medium tabular-nums text-zinc-900">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-2.5 flex items-center justify-between border-t border-zinc-950/[0.06] pt-2.5">
        <span className="text-[13px] text-zinc-500">Level</span>
        <span className="text-lg font-semibold tracking-[-0.02em] text-zinc-950">B2</span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- the exam */

const SECTIONS = [
  {
    icon: Headphones,
    name: "Listening",
    rows: [["Parts", "6"], ["Questions", "35"], ["Where", "Computer"]],
    marked: "computer",
  },
  {
    icon: BookOpen,
    name: "Reading",
    rows: [["Parts", "5"], ["Questions", "35"], ["Time", "60 minutes"]],
    marked: "computer",
  },
  {
    icon: PenLine,
    name: "Writing",
    rows: [["Tasks", "1.1, 1.2 and 2"], ["Time", "60 minutes"], ["Where", "On paper, by hand"]],
    marked: "teacher",
  },
  {
    icon: Mic,
    name: "Speaking",
    rows: [["Parts", "1.1, 1.2, 2 and 3"], ["Questions", "8"], ["Where", "Computer, recorded"]],
    marked: "teacher",
  },
] as const;

export function Exam() {
  return (
    <section id="exam" className="scroll-mt-16 border-b border-zinc-950/[0.06] bg-zinc-50/70 py-20 sm:py-28">
      <div className={wrap}>
        <Reveal>
        <SectionHead
          eyebrow="The exam"
          title="The same four sections as the real exam"
          text="Same order, same parts, same question types and timing. Take the full mock or any one section."
        />
        </Reveal>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SECTIONS.map((s, i) => (
            <Reveal key={s.name} delay={i * 80} className={cx(card, "flex flex-col p-5")}>
              <span className="grid size-9 place-items-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-inset ring-blue-600/10">
                <s.icon className="size-[18px]" />
              </span>
              <h3 className="mt-4 text-[17px] font-semibold tracking-[-0.01em] text-zinc-950">{s.name}</h3>
              <dl className="mt-3 flex-1 divide-y divide-zinc-950/[0.06] text-sm">
                {s.rows.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-2">
                    <dt className="text-zinc-500">{k}</dt>
                    <dd className="text-right font-medium text-zinc-900">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-[13px] text-zinc-500">
                Marked by {s.marked === "computer" ? "the computer" : "a teacher"}
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- how it works */

const STEPS = [
  { scene: ChatScene, title: "Book on Telegram", text: "Send us your name, the day you want and which sections. We reply with your time." },
  { scene: QrScene, title: "Log in with a QR code", text: "At the centre, scan the code on the screen with Telegram. No password, no account." },
  { scene: ExamScene, title: "Sit the exam", text: "Listening, Reading and Speaking on a computer. Writing on paper, like the real exam." },
  { scene: ResultScene, title: "Get your result", text: "A teacher marks Writing and Speaking. Then all your scores come to your Telegram." },
];

export function How() {
  return (
    <section id="how" className="scroll-mt-16 border-b border-zinc-950/[0.06] py-20 sm:py-28">
      <div className={wrap}>
        <Reveal>
          <SectionHead eyebrow="How it works" title="From booking to your result" />
        </Reveal>
        <ol className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 90} className={cx(card, "flex flex-col p-2.5")}>
              <s.scene />
              <div className="px-2.5 pb-2.5 pt-4">
                <span className="text-[13px] font-medium tabular-nums text-blue-600">Step {i + 1}</span>
                <h3 className="mt-1 text-[17px] font-semibold tracking-[-0.01em] text-zinc-950">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{s.text}</p>
              </div>
            </Reveal>
          ))}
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

export function Result() {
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
            eyebrow="Your result"
            title="Four scores and your level"
            text="Each section is scored from 0 to 75. The four are averaged into your level."
          />
          <dl className={cx(card, "mt-8 max-w-sm divide-y divide-zinc-950/[0.06] px-5")}>
            {LEVELS.map(([l, r]) => (
              <div key={l} className="flex items-center justify-between py-3 text-sm">
                <dt className="font-semibold text-zinc-950">{l}</dt>
                <dd className="tabular-nums text-zinc-600">{r}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-zinc-500">
            You get the result once every section you sat is marked. Writing and Speaking are marked by a teacher.
          </p>
        </Reveal>

        <Reveal delay={120} className={cx(card, "mx-auto w-full max-w-md p-6 shadow-[0_1px_2px_rgb(15_23_42/0.04),0_30px_60px_-24px_rgb(15_23_42/0.18)]")}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[15px] font-semibold text-zinc-950">Mock result</p>
              <p className="mt-0.5 text-[13px] text-zinc-500">Aziz Karimov · Full mock</p>
            </div>
            <span className="rounded-md bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-500">Example</span>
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
              <p className="text-[13px] text-zinc-500">Average</p>
              <p className="text-lg font-semibold tabular-nums text-zinc-950">56</p>
            </div>
            <div className="text-right">
              <p className="text-[13px] text-zinc-500">Level</p>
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

export function Book() {
  return (
    <section id="book" className="scroll-mt-16 py-20 sm:py-28">
      <div className={wrap}>
        <Reveal className={cx(card, "grid overflow-hidden lg:grid-cols-[1.25fr_1fr]")}>
          <div className="p-7 sm:p-10">
            <SectionHead eyebrow="Book a seat" title="Book in one message" />
            <ol className="mt-8 space-y-4">
              {[
                "Write to us on Telegram: your name, the day you want and which sections.",
                "We reply with your time.",
                "Come to the centre with your phone. You log in by scanning a QR code with Telegram.",
              ].map((t, i) => (
                <li key={t} className="flex gap-3.5 text-[15px] leading-relaxed text-zinc-700">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-600/15">
                    {i + 1}
                  </span>
                  {t}
                </li>
              ))}
            </ol>
            <a href={bookHref} className={buttonClass("primary", "xl", "mt-9")}>
              <Send />
              Book on Telegram
            </a>
          </div>

          <div className="border-t border-zinc-950/[0.06] bg-zinc-50/70 p-7 sm:p-10 lg:border-l lg:border-t-0">
            <dl className="divide-y divide-zinc-950/[0.06]">
              <InfoRow icon={<Send />} label="Telegram">
                <a href={bookHref} className="text-blue-600 hover:underline">{telegramLabel}</a>
              </InfoRow>
              <InfoRow icon={<Phone />} label="Phone">{site.phone}</InfoRow>
              <InfoRow icon={<MapPin />} label="Address">
                {site.centreName}
                <span className="block font-normal text-zinc-600">{site.address}</span>
              </InfoRow>
              <InfoRow icon={<Clock />} label="Open">{site.hours}</InfoRow>
            </dl>
            <div className="mt-6 rounded-lg bg-white p-4 ring-1 ring-zinc-950/[0.08]">
              <p className="text-[13px] font-medium text-zinc-500">Prices</p>
              <dl className="mt-2 space-y-2">
                {site.prices.map((p) => (
                  <div key={p.label} className="flex items-baseline justify-between gap-4 text-sm">
                    <dt className="text-zinc-700">{p.label}</dt>
                    <dd className="font-semibold tabular-nums text-zinc-950">{p.price}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </Reveal>
        <p className="mt-6 text-center text-sm text-zinc-500">
          More questions?{" "}
          <Link href="/faq" className="font-medium text-zinc-900 underline-offset-4 hover:underline">
            Read the FAQ
          </Link>
        </p>
      </div>
    </section>
  );
}
