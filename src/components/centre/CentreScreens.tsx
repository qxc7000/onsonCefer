"use client";
// Small full-screen pieces the centre flow is built from: login, choose mock, finished.
import { useEffect, useState } from "react";
import { BookOpen, CheckCircle2, Headphones, Loader2, Mic, PenLine, RefreshCw, Send, type LucideIcon } from "lucide-react";
import { cn } from "@/components/admin/ui";
import { Brand, submitButton } from "@/components/exam/shell";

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

/* ----------------------------------------------------------------- notice */

/**
 * Something has gone wrong and the candidate must be told, in words, with
 * something to press.
 *
 * The centre flow has no silent states: wherever it cannot carry on, it
 * ends up here rather than on an empty page. A candidate alone at a
 * machine with nothing on the screen has no way to tell a frozen computer
 * from a finished exam, and the desk gets called either way.
 */
export function CentreNotice({
  title,
  text,
  actionLabel,
  onAction,
}: {
  title: string;
  text: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <CentrePage>
      <Panel>
        <div className="px-8 py-8 text-center">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-zinc-950">{title}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-zinc-500">{text}</p>
          <button type="button" onClick={onAction} className={cn(submitButton, "mt-6 h-11 w-full text-[15px]")}>
            <RefreshCw className="size-4" />
            {actionLabel}
          </button>
        </div>
      </Panel>
    </CentrePage>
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
