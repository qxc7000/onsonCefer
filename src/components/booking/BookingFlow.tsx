"use client";

// /book: the one booking flow on the website. The bot asks the same four
// things in the same order (see bot/messages.ts), and both end in the same
// Booking row, so a student can start in one and finish in the other.
//
//   1 Test → 2 Place (centre recommended; centre picks a day and time)
//   → 3 Details (full name, phone) → 4 Payment (card, screenshot, no-refund tick)
//   → "We're checking your payment"
//
// The page is only reachable logged in (the server redirects to /login?next=).
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { BookingStatusReport } from "@/app/book/actions";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Clock,
  Copy,
  House,
  ImageUp,
  Loader2,
  MapPin,
  Send,
  X,
} from "lucide-react";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { useLang, useT } from "@/lib/i18n/client";
import type { TestKind } from "@/lib/i18n/dict";
import { dayChip, dayKey, shortWhen, timeOf } from "@/lib/i18n/dates";

export type CatalogTest = { id: string; title: string; kind: TestKind; minutes: number; price: number };
/** A centre time with free seats left. `start` is an ISO string. */
export type Slot = { id: string; start: string; seatsLeft: number };
export type Place = "centre" | "online";
export type BookingSettings = {
  card: string;
  cardHolder: string;
  address: string;
  /**
   * The t.me link to the bot, up to and including `pay_`; the booking code
   * is appended. A prefix rather than a function because this crosses from
   * a server page into this client component, and only data can make that
   * journey. e.g. https://t.me/cefermock_bot?start=pay_
   */
  botPayLink: string;
};
export type Me = { name: string; username: string | null; phone: string | null };
export type BookingInput = { testId: string; place: Place; slotId: string | null; fullName: string; phone: string };
export type BookingActions = {
  /** Make (or reuse) a booking waiting for payment. A centre seat is held while they pay. */
  create: (input: BookingInput) => Promise<{ code: string } | { error: "slot_full" | "invalid" }>;
  /** FormData: code, file, noRefund="yes". Moves the booking to "checking". */
  sendScreenshot: (form: FormData) => Promise<{ ok: true } | { error: string }>;
  /** Polled on the payment step, so a screenshot sent in the bot moves this page on too. */
  status: (code: string) => Promise<BookingStatusReport>;
};

const card = "rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]";
/** "901234567" → "90 123 45 67" */
function fmtPhone(d: string) {
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" ");
}
function fmtCard(c: string) {
  return c.replace(/\D/g, "").replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function BookingFlow({
  tests,
  initialTestId,
  slots,
  settings,
  me,
  actions,
  resume,
}: {
  tests: CatalogTest[];
  initialTestId?: string;
  /** An open booking (waiting for payment, or rejected): start on the payment step. */
  resume?: BookingInput & { code: string };
  slots: Slot[];
  settings: BookingSettings;
  me: Me;
  actions: BookingActions;
}) {
  const t = useT();
  const lang = useLang();

  const [step, setStep] = useState(resume ? 4 : initialTestId && tests.some((x) => x.id === initialTestId) ? 2 : 1);
  const [testId, setTestId] = useState(resume?.testId ?? initialTestId ?? "");
  const [place, setPlace] = useState<Place | null>(resume?.place ?? null);
  const [day, setDay] = useState<string | null>(null);
  const [slotId, setSlotId] = useState<string | null>(resume?.slotId ?? null);
  const [fullName, setFullName] = useState(resume?.fullName ?? me.name);
  const [phone, setPhone] = useState((resume?.phone ?? me.phone ?? "").replace(/\D/g, "").replace(/^998/, "").slice(0, 9));
  const [code, setCode] = useState<string | null>(resume?.code ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [noRefund, setNoRefund] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const test = tests.find((x) => x.id === testId) ?? null;
  const slot = slots.find((s) => s.id === slotId) ?? null;
  const days = useMemo(() => {
    const m = new Map<string, Slot[]>();
    for (const s of slots) m.set(dayKey(s.start), [...(m.get(dayKey(s.start)) ?? []), s]);
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [slots]);
  const daySlots = days.find(([k]) => k === day)?.[1] ?? [];

  const nameOk = fullName.trim().split(/\s+/).length >= 2;
  const phoneOk = phone.length === 9;
  const canNext =
    (step === 1 && !!test) || (step === 2 && (place === "online" || (place === "centre" && !!slot))) || (step === 3 && nameOk && phoneOk);

  // While they pay, check every few seconds: a screenshot sent in the bot
  // moves this page on as well.
  useEffect(() => {
    if (step !== 4 || !code || sent) return;
    const id = setInterval(async () => {
      const s = await actions.status(code).catch(() => null);
      if (s && (s.state === "checking" || s.state === "confirmed")) setSent(true);
    }, 5000);
    return () => clearInterval(id);
  }, [step, code, sent, actions]);

  async function next() {
    setError(null);
    if (step < 3) return setStep(step + 1);
    if (step === 3 && test && place) {
      setBusy(true);
      const r = await actions
        .create({ testId: test.id, place, slotId: place === "centre" ? slotId : null, fullName: fullName.trim(), phone: `+998${phone}` })
        .catch(() => ({ error: "invalid" as const }));
      setBusy(false);
      if ("code" in r) {
        setCode(r.code);
        setStep(4);
      } else if (r.error === "slot_full") {
        setSlotId(null);
        setStep(2);
        setError(t.book.full);
      } else setError(t.common.tryAgain);
    }
  }

  async function send() {
    if (!code || !file || !noRefund) return;
    setBusy(true);
    setError(null);
    const fd = new FormData();
    fd.set("code", code);
    fd.set("file", file);
    fd.set("noRefund", "yes");
    const r = await actions.sendScreenshot(fd).catch(() => ({ error: t.common.tryAgain }));
    setBusy(false);
    if ("ok" in r) setSent(true);
    else setError(r.error);
  }

  if (sent) return <Sent />;

  const summary = (
    <aside className={cx(card, "h-fit p-5 lg:sticky lg:top-24")}>
      <p className="text-[13px] font-medium text-zinc-500">{t.book.summary}</p>
      <dl className="mt-3 space-y-3 text-[14px]">
        {/* Section first, then the mock's name — the same order as the
            picker above it, and never the same word twice. */}
        <SumRow label={t.book.steps[0]} value={test ? `${t.kind[test.kind]} · ${test.title}` : null} />
        <SumRow
          label={t.book.steps[1]}
          value={
            place === "online"
              ? t.book.online
              : place === "centre"
                ? slot
                  ? `${t.book.centre} · ${shortWhen(slot.start, lang)}`
                  : t.book.centre
                : null
          }
        />
        {step >= 4 ? <SumRow label={t.book.fullName} value={fullName} /> : null}
      </dl>
      <div className="mt-4 flex items-baseline justify-between border-t border-zinc-950/[0.06] pt-4">
        <span className="text-[14px] text-zinc-500">{t.book.payAmount}</span>
        <span className="text-[20px] font-semibold tabular-nums tracking-[-0.01em] text-zinc-950">{test ? t.common.price(test.price) : "—"}</span>
      </div>
      <p className="mt-2 text-[12px] text-zinc-500">{t.refund.short}</p>
    </aside>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8">
      <div className="min-w-0">
        <Progress step={step} labels={t.book.steps} label={t.book.stepOf(step, 4)} />

        <section className={cx(card, "mt-5 p-5 sm:p-7")}>
          {step === 1 ? (
            <>
              <H>{t.book.pickTest}</H>
              <TestPicker tests={tests} value={testId} onChange={setTestId} />
            </>
          ) : step === 2 ? (
            <>
              <H>{t.book.pickPlace}</H>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <Choice
                  selected={place === "centre"}
                  onClick={() => setPlace("centre")}
                  icon={<Building2 />}
                  title={t.book.centre}
                  badge={t.book.recommended}
                  body={t.book.centreWhy}
                />
                <Choice selected={place === "online"} onClick={() => setPlace("online")} icon={<House />} title={t.book.online} body={t.book.onlineWhy} />
              </div>

              {place === "centre" ? (
                <div className="mt-7">
                  <p className="text-[14px] font-semibold text-zinc-950">{t.book.pickDay}</p>
                  <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
                    {days.map(([k, list]) => {
                      const free = list.some((s) => s.seatsLeft > 0);
                      const c = dayChip(list[0].start, lang);
                      return (
                        <button
                          key={k}
                          type="button"
                          disabled={!free}
                          onClick={() => {
                            setDay(k);
                            setSlotId(null);
                          }}
                          className={cx(
                            "flex w-[68px] shrink-0 flex-col items-center rounded-lg py-2.5 ring-1 transition",
                            day === k ? "bg-blue-600 text-white ring-blue-600" : "bg-white text-zinc-900 ring-zinc-950/10 hover:ring-zinc-950/25",
                            !free && "cursor-not-allowed opacity-40",
                          )}
                        >
                          <span className={cx("text-[11px] font-medium uppercase", day === k ? "text-blue-100" : "text-zinc-500")}>
                            {c.weekday}
                          </span>
                          <span className="text-[19px] font-semibold tabular-nums leading-tight">{c.day}</span>
                          <span className={cx("text-[11px]", day === k ? "text-blue-100" : "text-zinc-500")}>{c.month}</span>
                        </button>
                      );
                    })}
                  </div>

                  {day ? (
                    <>
                      <p className="mt-6 text-[14px] font-semibold text-zinc-950">{t.book.pickTime}</p>
                      {daySlots.some((s) => s.seatsLeft > 0) ? (
                        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {daySlots.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              disabled={s.seatsLeft <= 0}
                              onClick={() => setSlotId(s.id)}
                              className={cx(
                                "rounded-lg px-3 py-2.5 text-left ring-1 transition",
                                slotId === s.id ? "bg-blue-50 ring-2 ring-blue-600" : "bg-white ring-zinc-950/10 hover:ring-zinc-950/25",
                                s.seatsLeft <= 0 && "cursor-not-allowed opacity-40",
                              )}
                            >
                              <span className="block text-[16px] font-semibold tabular-nums text-zinc-950">
                                {timeOf(s.start)}
                              </span>
                              <span className={cx("text-[12px]", s.seatsLeft <= 2 && s.seatsLeft > 0 ? "font-medium text-amber-700" : "text-zinc-500")}>
                                {s.seatsLeft > 0 ? t.book.seatsLeft(s.seatsLeft) : t.book.full}
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-3 text-[14px] text-zinc-500">{t.book.noTimes}</p>
                      )}
                    </>
                  ) : null}

                  <p className="mt-6 flex items-start gap-2 text-[13px] text-zinc-500">
                    <MapPin className="mt-0.5 size-4 shrink-0" />
                    <span>
                      <b className="font-medium text-zinc-700">{t.book.address}:</b> {settings.address}
                    </span>
                  </p>
                </div>
              ) : null}
            </>
          ) : step === 3 ? (
            <>
              <H>{t.book.detailsTitle}</H>
              <div className="mt-6 space-y-5">
                <Label text={t.book.fullName} hint={t.book.fullNameHint} htmlFor="b-name">
                  <input
                    id="b-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                    className="h-11 w-full rounded-lg bg-white px-3.5 text-[15px] text-zinc-950 ring-1 ring-inset ring-zinc-950/15 outline-none transition focus:ring-2 focus:ring-blue-600"
                  />
                </Label>
                <Label text={t.book.phone} hint={t.book.phoneHint} htmlFor="b-phone">
                  <div className="flex h-11 items-center rounded-lg bg-white ring-1 ring-inset ring-zinc-950/15 transition focus-within:ring-2 focus-within:ring-blue-600">
                    <span className="border-r border-zinc-950/10 px-3.5 text-[15px] font-medium text-zinc-500">+998</span>
                    <input
                      id="b-phone"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      placeholder="90 123 45 67"
                      value={fmtPhone(phone)}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").replace(/^998/, "").slice(0, 9))}
                      className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-[15px] tabular-nums tracking-wide text-zinc-950 outline-none placeholder:text-zinc-400"
                    />
                  </div>
                </Label>
                <div>
                  <p className="mb-1.5 text-[14px] font-medium text-zinc-900">{t.book.telegram}</p>
                  <p className="flex h-11 items-center gap-2 rounded-lg bg-zinc-50 px-3.5 text-[15px] text-zinc-600 ring-1 ring-inset ring-zinc-950/[0.06]">
                    <Send className="size-4 text-blue-600" />
                    {me.username ? `@${me.username}` : t.book.noUsername}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <H>{t.book.payTitle}</H>
                {code ? (
                  <span className="text-[13px] text-zinc-500">
                    {t.book.yourCode}: <b className="font-mono font-semibold tracking-wider text-zinc-900">{code}</b>
                  </span>
                ) : null}
              </div>

              <ol className="mt-6 space-y-6">
                <Step n={1}>
                  {t.book.payStep1(test ? t.common.price(test.price) : "")}
                  <CardNumber number={settings.card} holder={settings.cardHolder} amount={test ? t.common.price(test.price) : ""} />
                </Step>
                <Step n={2}>
                  {t.book.payStep2}
                  <Upload file={file} onFile={setFile} />
                </Step>
                <Step n={3}>{t.book.payStep3}</Step>
              </ol>

              <label className="mt-7 flex cursor-pointer items-start gap-3 rounded-lg bg-amber-50/70 p-3.5 ring-1 ring-inset ring-amber-600/20">
                <input
                  type="checkbox"
                  checked={noRefund}
                  onChange={(e) => setNoRefund(e.target.checked)}
                  className="mt-0.5 size-[18px] shrink-0 accent-blue-600"
                />
                <span className="text-[14px] font-medium text-amber-900">{t.book.noRefund}</span>
              </label>

              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button type="button" disabled={!file || !noRefund || busy} onClick={send} className={buttonClass("primary", "lg", "sm:flex-1")}>
                  {busy ? <Loader2 className="animate-spin" /> : <Check />}
                  {busy ? t.book.sending : t.book.send}
                </button>
                <span className="text-center text-[13px] text-zinc-400">{t.book.orBot}</span>
                <a
                  href={code && noRefund ? settings.botPayLink + code : undefined}
                  target="_blank"
                  rel="noreferrer"
                  aria-disabled={!code || !noRefund}
                  className={buttonClass("outline", "lg", cx("sm:flex-1", (!code || !noRefund) && "pointer-events-none opacity-50"))}
                >
                  <Send />
                  {t.book.sendInBot}
                </a>
              </div>
              {!noRefund ? <p className="mt-2 text-[13px] text-zinc-500">{t.book.noRefundNeeded}</p> : null}
              <p className="mt-5 text-[13px] leading-relaxed text-zinc-500">{t.book.cash}</p>
            </>
          )}

          {error ? (
            <p role="alert" className="mt-5 rounded-lg bg-red-50 px-3.5 py-2.5 text-[14px] font-medium text-red-700 ring-1 ring-inset ring-red-600/15">
              {error}
            </p>
          ) : null}
        </section>

        <div className="mt-5 flex items-center justify-between gap-3">
          {step > 1 ? (
            <button type="button" onClick={() => setStep(step - 1)} className={buttonClass("ghost", "lg")} disabled={busy}>
              <ArrowLeft />
              {t.common.back}
            </button>
          ) : (
            <span />
          )}
          {step < 4 ? (
            <button type="button" onClick={next} disabled={!canNext || busy} className={buttonClass("primary", "lg", "min-w-40")}>
              {busy ? <Loader2 className="animate-spin" /> : null}
              {t.common.next}
              {!busy ? <ArrowRight /> : null}
            </button>
          ) : null}
        </div>
      </div>
      {summary}
    </div>
  );
}

/* ------------------------------------------------------------------ parts -- */

function H({ children }: { children: ReactNode }) {
  return <h2 className="text-[19px] font-semibold tracking-[-0.01em] text-zinc-950">{children}</h2>;
}

function Progress({ step, labels, label }: { step: number; labels: string[]; label: string }) {
  return (
    <div>
      <p className="text-[13px] font-medium text-zinc-500">{label}</p>
      <ol className="mt-2.5 grid grid-cols-4 gap-2">
        {labels.map((l, i) => (
          <li key={l}>
            <div className={cx("h-1.5 rounded-full transition-colors", i + 1 <= step ? "bg-blue-600" : "bg-zinc-200")} />
            {/* Wraps rather than truncates: the Uzbek labels are longer
                than the English ones and "Maʼlumotlarin…" is not a word. */}
            <p className={cx("mt-2 hidden text-[13px] leading-tight break-words sm:block", i + 1 === step ? "font-semibold text-zinc-950" : "text-zinc-500")}>{l}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function SumRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-[12px] text-zinc-500">{label}</dt>
      <dd className={cx("mt-0.5 font-medium", value ? "text-zinc-950" : "text-zinc-300")}>{value ?? "—"}</dd>
    </div>
  );
}

function TestPicker({ tests, value, onChange }: { tests: CatalogTest[]; value: string; onChange: (id: string) => void }) {
  const t = useT();
  const order: TestKind[] = ["full", "listening", "reading", "writing", "speaking"];
  const sorted = [...tests].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  return (
    <div role="radiogroup" className="mt-5 space-y-2.5">
      {sorted.map((x) => {
        const on = value === x.id;
        const note = x.kind === "full" ? t.kind.fullNote : x.kind === "writing" || x.kind === "speaking" ? t.kind.harderNote : null;
        return (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(x.id)}
            className={cx(
              "flex w-full items-center gap-4 rounded-xl p-4 text-left ring-1 transition",
              on ? "bg-blue-50/60 ring-2 ring-blue-600" : "bg-white ring-zinc-950/10 hover:ring-zinc-950/25",
            )}
          >
            <Radio on={on} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 text-[15px] font-semibold text-zinc-950">
                {t.kind[x.kind]}
                <span className="font-normal text-zinc-500">· {x.title}</span>
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[13px] text-zinc-500">
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5" />
                  {t.common.minutes(x.minutes)}
                </span>
                {note ? <span>{note}</span> : null}
              </p>
            </div>
            <span className="shrink-0 text-[15px] font-semibold tabular-nums text-zinc-950">{t.common.price(x.price)}</span>
          </button>
        );
      })}
    </div>
  );
}

function Radio({ on }: { on: boolean }) {
  return (
    <span className={cx("grid size-5 shrink-0 place-items-center rounded-full ring-1 ring-inset", on ? "bg-blue-600 ring-blue-600" : "bg-white ring-zinc-950/25")}>
      {on ? <span className="size-2 rounded-full bg-white" /> : null}
    </span>
  );
}

function Choice({
  selected,
  onClick,
  icon,
  title,
  badge,
  body,
}: {
  selected: boolean;
  onClick: () => void;
  icon: ReactNode;
  title: string;
  badge?: string;
  body: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cx(
        "relative flex flex-col rounded-xl p-5 text-left ring-1 transition",
        selected ? "bg-blue-50/60 ring-2 ring-blue-600" : "bg-white ring-zinc-950/10 hover:ring-zinc-950/25",
      )}
    >
      <div className="flex items-center justify-between">
        <span
          className={cx(
            "grid size-10 place-items-center rounded-lg [&_svg]:size-5",
            selected ? "bg-blue-600 text-white" : "bg-zinc-100 text-zinc-700",
          )}
        >
          {icon}
        </span>
        <Radio on={selected} />
      </div>
      <p className="mt-4 flex flex-wrap items-center gap-2 text-[16px] font-semibold text-zinc-950">
        {title}
        {badge ? <span className="rounded-md bg-blue-600 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">{badge}</span> : null}
      </p>
      <p className="mt-1.5 text-[14px] leading-relaxed text-zinc-600">{body}</p>
    </button>
  );
}

function Label({ text, hint, htmlFor, children }: { text: string; hint?: string; htmlFor: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[14px] font-medium text-zinc-900">
        {text}
      </label>
      {children}
      {hint ? <p className="mt-1.5 text-[13px] text-zinc-500">{hint}</p> : null}
    </div>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3.5">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-600/15">
        {n}
      </span>
      <div className="min-w-0 flex-1 text-[15px] leading-relaxed text-zinc-700">{children}</div>
    </li>
  );
}

function CardNumber({ number, holder, amount }: { number: string; holder: string; amount: string }) {
  const t = useT();
  const [copied, setCopied] = useState<"card" | "sum" | null>(null);
  const copy = (what: "card" | "sum", text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopied(what);
    setTimeout(() => setCopied(null), 1500);
  };
  return (
    <div className="mt-3 overflow-hidden rounded-xl bg-zinc-950 text-white">
      <div className="flex items-center justify-between gap-3 px-4 pb-1 pt-4">
        <p className="font-mono text-[19px] font-semibold tracking-[0.08em] tabular-nums sm:text-[21px]">{fmtCard(number)}</p>
        <button
          type="button"
          onClick={() => copy("card", number.replace(/\D/g, ""))}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-white/10 px-2.5 text-[13px] font-medium hover:bg-white/20"
        >
          {copied === "card" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied === "card" ? t.common.copied : t.common.copy}
        </button>
      </div>
      <p className="px-4 pb-4 text-[13px] text-zinc-400">
        {t.book.nameOnCard}: <span className="font-medium text-zinc-200">{holder}</span>
      </p>
      <div className="flex items-center justify-between border-t border-white/10 bg-white/[0.04] px-4 py-3">
        <span className="text-[13px] text-zinc-400">{t.book.payAmount}</span>
        <button type="button" onClick={() => copy("sum", amount.replace(/\D/g, ""))} className="inline-flex items-center gap-2 text-[16px] font-semibold tabular-nums">
          {amount}
          {copied === "sum" ? <Check className="size-3.5 text-zinc-400" /> : <Copy className="size-3.5 text-zinc-400" />}
        </button>
      </div>
    </div>
  );
}

function Upload({ file, onFile }: { file: File | null; onFile: (f: File | null) => void }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return;
    const u = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the preview follows the picked file
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!/^image\/(png|jpe?g|webp|heic)$/.test(f.type) || f.size > 10 * 1024 * 1024) return;
    onFile(f);
  };
  return (
    <div className="mt-3">
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/heic" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      {file && url ? (
        <div className="flex items-center gap-3 rounded-xl bg-white p-2.5 ring-1 ring-zinc-950/10">
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview, not a served image */}
          <img src={url} alt="" className="size-14 rounded-lg object-cover ring-1 ring-zinc-950/10" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-medium text-zinc-900">{file.name}</p>
            <p className="text-[12px] text-zinc-500">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
          </div>
          <button type="button" onClick={() => input.current?.click()} className={buttonClass("ghost", "sm")}>
            {t.book.change}
          </button>
          <button type="button" aria-label={t.common.cancel} onClick={() => onFile(null)} className={buttonClass("ghost", "icon")}>
            <X />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pick(e.dataTransfer.files?.[0]);
          }}
          className="flex w-full flex-col items-center rounded-xl border-2 border-dashed border-zinc-950/15 bg-zinc-50/60 px-4 py-7 text-center transition hover:border-blue-600/50 hover:bg-blue-50/40"
        >
          <ImageUp className="size-6 text-zinc-400" />
          <span className="mt-2 text-[15px] font-semibold text-zinc-900">{t.book.upload}</span>
          <span className="mt-0.5 text-[12px] text-zinc-500">{t.book.uploadHint}</span>
        </button>
      )}
    </div>
  );
}

function Sent() {
  const t = useT();
  return (
    <div className={cx(card, "mx-auto max-w-lg px-6 py-12 text-center sm:px-10")}>
      <div className="mx-auto grid size-14 place-items-center rounded-full bg-amber-50 ring-1 ring-amber-600/20">
        <Clock className="size-6 text-amber-600" />
      </div>
      <h2 className="mt-5 text-[22px] font-semibold tracking-[-0.02em] text-zinc-950">⏳ {t.book.sentTitle}</h2>
      <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-zinc-600">{t.book.sentBody}</p>
      <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
        <Link href="/profile" className={buttonClass("primary", "lg")}>
          {t.book.toMyTests}
        </Link>
        <Link href="/" className={buttonClass("outline", "lg")}>
          {t.common.home}
        </Link>
      </div>
    </div>
  );
}
