"use client";
// Small full-screen pieces the centre flow is built from: login, choose mock, finished.
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { BookOpen, CheckCircle2, Headphones, Loader2, Mic, PenLine, RefreshCw, Send, type LucideIcon } from "lucide-react";
import { cn } from "@/components/admin/ui";
import { Brand, backButton, submitButton } from "@/components/exam/shell";

export type CentreSkill = "listening" | "reading" | "writing" | "speaking";
export const CENTRE_ORDER: CentreSkill[] = ["listening", "reading", "writing", "speaking"];
export const SKILL_ICON: Record<CentreSkill, LucideIcon> = { listening: Headphones, reading: BookOpen, writing: PenLine, speaking: Mic };

/** The page every centre screen sits on: brand on the left, anything on the right, content centred. */
export function CentrePage({ right, children, wide }: { right?: React.ReactNode; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 font-sans text-zinc-900 antialiased">
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-zinc-950/[0.06] bg-white px-6">
        <Brand sub="Mock exam centre" />
        {right}
      </header>
      <main className="grid flex-1 place-items-center px-6 py-10">
        <div className={cn("w-full", wide ? "max-w-2xl" : "max-w-md")}>{children}</div>
      </main>
    </div>
  );
}

export function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04),0_8px_24px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]", className)}>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ login */

export function LoginScreen({
  qr,
  error,
  onRefresh,
}: {
  /** The t.me deep link to encode, and when it stops working (ms since epoch). null while it loads. */
  qr: { url: string; expiresAt: number } | null;
  /** "not-configured" when the bot has no token; any other string is shown as is. */
  error: string | null;
  onRefresh: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const left = qr ? Math.max(0, Math.ceil((qr.expiresAt - now) / 1000)) : 0;
  const expired = qr !== null && left === 0;

  return (
    <CentrePage>
      <Panel>
        <div className="px-8 pb-2 pt-8 text-center">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-zinc-950">Log in with Telegram</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-zinc-500">Scan with your phone camera, then tap <b className="font-semibold text-zinc-900">Start</b> in Telegram.</p>
        </div>

        <div className="px-8 py-6">
          {error === "not-configured" ? (
            <div className="rounded-xl bg-amber-50 p-5 text-center text-sm text-amber-900 ring-1 ring-inset ring-amber-600/20">
              Telegram isn&apos;t set up on this computer yet. Please tell the desk.
            </div>
          ) : error ? (
            <div className="rounded-xl bg-red-50 p-5 text-center text-sm text-red-700 ring-1 ring-inset ring-red-600/15">
              {error}
              <button type="button" onClick={onRefresh} className={cn(backButton, "mt-3 w-full")}><RefreshCw className="size-4" />Try again</button>
            </div>
          ) : (
            <div className="relative mx-auto aspect-square w-60 rounded-2xl bg-white p-4 ring-1 ring-zinc-950/10">
              {qr ? (
                <QRCodeSVG value={qr.url} size={512} level="M" className={cn("size-full transition-opacity", expired && "opacity-10")} />
              ) : (
                <div className="grid size-full place-items-center"><Loader2 className="size-6 animate-spin text-zinc-400" /></div>
              )}
              {expired ? (
                <div className="absolute inset-0 grid place-items-center">
                  <button type="button" onClick={onRefresh} className={submitButton}><RefreshCw className="size-4" />New code</button>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {!error ? (
          <div className="flex items-center justify-center gap-2 border-t border-zinc-950/[0.06] bg-zinc-50/60 px-8 py-4 text-[13px] text-zinc-500">
            {qr && !expired ? (
              <>
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-blue-400 opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-blue-600" />
                </span>
                Waiting for Telegram · code works for {left}s
              </>
            ) : expired ? (
              "The code has expired."
            ) : (
              "Making your code…"
            )}
          </div>
        ) : null}
      </Panel>
      <p className="mt-5 text-center text-[13px] text-zinc-500">Your result will be sent to this Telegram account.</p>
    </CentrePage>
  );
}

/* ------------------------------------------------------------ choose mock */

export type MockChoice = "full" | CentreSkill;

export function ChooseMock({
  firstName,
  options,
  busy,
  error,
  onStart,
  onLogout,
}: {
  firstName: string;
  /** Per section: its name, how long it takes, and whether a test is in use for it. */
  options: Record<CentreSkill, { name: string; minutes: string; available: boolean }>;
  busy: boolean;
  error: string | null;
  onStart: (choice: MockChoice) => void;
  onLogout: () => void;
}) {
  const fullAvailable = CENTRE_ORDER.every((k) => options[k].available);
  const [choice, setChoice] = useState<MockChoice | null>(fullAvailable ? "full" : (CENTRE_ORDER.find((k) => options[k].available) ?? null));

  return (
    <CentrePage
      wide
      right={
        <button type="button" onClick={onLogout} className="text-[13px] font-medium text-zinc-500 hover:text-zinc-900">
          Not you? Log out
        </button>
      }
    >
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-zinc-950">Hi, {firstName}</h1>
      <p className="mt-1 text-[15px] text-zinc-500">Which mock are you taking today?</p>

      <fieldset className="mt-6 space-y-2.5">
        <legend className="sr-only">Choose a mock</legend>
        <MockRow
          choice={choice}
          setChoice={setChoice}
          value="full"
          title="Full mock"
          sub={`${CENTRE_ORDER.map((k) => options[k].name).join(", ")} · about 3 hours`}
          icon={CheckCircle2}
          available={fullAvailable}
        />
        <div className="flex items-center gap-3 py-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
          <span className="h-px flex-1 bg-zinc-950/[0.08]" />or one section<span className="h-px flex-1 bg-zinc-950/[0.08]" />
        </div>
        <div className="grid grid-cols-2 gap-2.5 max-sm:grid-cols-1">
          {CENTRE_ORDER.map((k) => (
            <MockRow key={k} choice={choice} setChoice={setChoice} value={k} title={options[k].name} sub={options[k].minutes} icon={SKILL_ICON[k]} available={options[k].available} />
          ))}
        </div>
      </fieldset>

      {error ? <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-inset ring-red-600/15">{error}</p> : null}

      <button type="button" disabled={!choice || busy} onClick={() => choice && onStart(choice)} className={cn(submitButton, "mt-6 h-11 w-full text-[15px]")}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : null}
        Start
      </button>
    </CentrePage>
  );
}

function MockRow({ choice, setChoice, value, title, sub, icon: Icon, available }: { choice: MockChoice | null; setChoice: (v: MockChoice) => void; value: MockChoice; title: string; sub: string; icon: LucideIcon; available: boolean }) {
  const on = choice === value;
  return (
    <label
      className={cn(
        "flex items-center gap-4 rounded-xl px-4 py-3.5 ring-1 ring-inset transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue-600",
        !available ? "cursor-not-allowed bg-zinc-50 opacity-60 ring-zinc-950/[0.06]" : on ? "cursor-pointer bg-blue-50/70 ring-2 ring-blue-600" : "cursor-pointer bg-white ring-zinc-950/10 hover:bg-zinc-50",
      )}
    >
      <input type="radio" name="mock" value={value} checked={on} disabled={!available} onChange={() => setChoice(value)} className="sr-only" />
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg ring-1 ring-inset", on ? "bg-white text-blue-600 ring-blue-600/20" : "bg-zinc-50 text-zinc-500 ring-zinc-950/[0.06]")}>
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-zinc-950">{title}</span>
        <span className="block text-[13px] text-zinc-500">{available ? sub : "No test available right now"}</span>
      </span>
      <span className={cn("grid size-5 shrink-0 place-items-center rounded-full ring-1 ring-inset", on ? "bg-blue-600 ring-blue-600" : "bg-white ring-zinc-950/20")}>
        {on ? <span className="size-2 rounded-full bg-white" /> : null}
      </span>
    </label>
  );
}

/* --------------------------------------------------------------- finished */

export function FinishedScreen({
  username,
  tookWriting,
  onNext,
  autoLogoutSeconds = 30,
}: {
  username: string | null;
  tookWriting: boolean;
  onNext: () => void;
  autoLogoutSeconds?: number;
}) {
  const [left, setLeft] = useState(autoLogoutSeconds);
  useEffect(() => {
    const id = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (left <= 0) onNext();
  }, [left, onNext]);

  return (
    <CentrePage>
      <Panel>
        <div className="px-8 pb-8 pt-10 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-blue-50 text-blue-600 ring-1 ring-inset ring-blue-600/15">
            <CheckCircle2 className="size-7" />
          </span>
          <h1 className="mt-5 text-2xl font-semibold tracking-[-0.02em] text-zinc-950">You&apos;re finished</h1>
          {tookWriting ? (
            <p className="mx-auto mt-3 max-w-xs rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 ring-1 ring-inset ring-amber-600/20">
              Hand your Writing paper to the desk.
            </p>
          ) : null}
          <p className="mx-auto mt-4 max-w-xs text-[15px] leading-relaxed text-zinc-500">
            Your result will come to Telegram{username ? <> at <b className="font-semibold text-zinc-900">@{username}</b></> : null} once marking is done.
          </p>
        </div>
        <div className="flex items-center gap-3 border-t border-zinc-950/[0.06] bg-zinc-50/60 px-8 py-4">
          <Send className="size-4 text-zinc-400" />
          <span className="flex-1 text-[13px] text-zinc-500">Logging out in {Math.max(0, left)}s</span>
          <button type="button" onClick={onNext} className={submitButton}>Next student</button>
        </div>
      </Panel>
    </CentrePage>
  );
}
