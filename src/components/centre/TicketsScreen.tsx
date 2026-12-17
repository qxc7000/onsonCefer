"use client";

// The centre PC after the QR login: the student's paid tests that haven't been
// taken yet. This replaces ChooseMock (which picked the "In use" paper):
// at the centre a student sits exactly the test they paid for, online or at
// the desk. Nothing paid → a clear message for the desk.
import { useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/components/admin/ui";
import { buttonClass } from "@/components/ui/button-styles";
import { CentrePage, SKILL_ICON, type CentreSkill } from "./CentreScreens";

export type Ticket = {
  /** The attempt to start. */
  id: string;
  skill: CentreSkill;
  title: string;
  /** "60 minutes", "35 min + 10 to check" */
  time: string;
  /** Started before and not finished: it resumes. */
  started?: boolean;
};

export function TicketsScreen({
  firstName,
  tickets,
  busy,
  error,
  onStart,
  onRefresh,
  onLogout,
}: {
  firstName: string;
  tickets: Ticket[];
  busy: boolean;
  error: string | null;
  onStart: (ticketId: string) => void;
  /** Re-check after the desk marks a cash payment. */
  onRefresh: () => void;
  onLogout: () => void;
}) {
  const [choice, setChoice] = useState<string | null>(tickets[0]?.id ?? null);
  const picked = tickets.find((t) => t.id === choice) ?? null;

  return (
    <CentrePage
      wide
      right={
        <button type="button" onClick={onLogout} className="text-[13px] font-medium text-zinc-500 hover:text-zinc-900">
          Not you? Log out
        </button>
      }
    >
      <h1 className="text-2xl font-semibold tracking-[-0.02em] text-zinc-950">Hi, {firstName}</h1>

      {tickets.length === 0 ? (
        <div className="mt-6 rounded-2xl bg-white p-8 text-center shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
          <p className="text-[15px] font-semibold text-zinc-950">No paid test yet</p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-zinc-500">
            Pay at the desk, or online on the Tests page. Once it&apos;s paid, press Check again.
          </p>
          <button type="button" onClick={onRefresh} className={buttonClass("outline", "lg", "mt-5")}>
            <RefreshCw />
            Check again
          </button>
        </div>
      ) : (
        <>
          <p className="mt-1 text-[15px] text-zinc-500">
            {tickets.length === 1 ? "Your paid test:" : "Your paid tests. Which one now?"}
          </p>
          <fieldset className="mt-6 space-y-2.5">
            <legend className="sr-only">Choose a test</legend>
            {tickets.map((t) => {
              const Icon = SKILL_ICON[t.skill];
              const on = choice === t.id;
              return (
                <label
                  key={t.id}
                  className={cn(
                    "flex cursor-pointer items-center gap-4 rounded-xl px-4 py-3.5 ring-1 ring-inset transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue-600",
                    on ? "bg-blue-50/70 ring-2 ring-blue-600" : "bg-white ring-zinc-950/10 hover:bg-zinc-50",
                  )}
                >
                  <input type="radio" name="ticket" value={t.id} checked={on} onChange={() => setChoice(t.id)} className="sr-only" />
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-lg ring-1 ring-inset",
                      on ? "bg-white text-blue-600 ring-blue-600/20" : "bg-zinc-50 text-zinc-500 ring-zinc-950/[0.06]",
                    )}
                  >
                    <Icon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium text-zinc-950">{t.title}</span>
                    <span className="block text-[13px] text-zinc-500">{t.time}</span>
                  </span>
                  {t.started ? (
                    <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20">
                      Started
                    </span>
                  ) : null}
                </label>
              );
            })}
          </fieldset>

          {error ? <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-inset ring-red-600/15">{error}</p> : null}

          <button
            type="button"
            disabled={!picked || busy}
            onClick={() => picked && onStart(picked.id)}
            className={buttonClass("primary", "xl", "mt-6 w-full")}
          >
            {busy ? <Loader2 className="animate-spin" /> : null}
            {picked?.started ? "Continue" : "Start"}
          </button>
        </>
      )}
    </CentrePage>
  );
}
