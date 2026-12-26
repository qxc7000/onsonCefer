"use client";

// /admin/settings: prices, the card students pay to, and the centre's times.
// Saved in the database, so changing them needs no code change. Super admin only.
// The centre times are a weekly pattern; the server turns it into bookable
// times for the next 14 days, minus closed days.
import { useState } from "react";
import type { ActionResult } from "@/lib/admin/result";
import { Plus, Save, X } from "lucide-react";
import { Button, Card, Field, Input, PageHeader, Toast, cn, useToast } from "@/components/admin/ui";

export type TestKind = "full" | "listening" | "reading" | "writing" | "speaking";
export type Settings = {
  prices: Record<TestKind, number>;
  card: string;
  cardHolder: string;
  address: string;
  seatsPerTime: number;
  /** 0 = Monday … 6 = Sunday. Times as "HH:MM". */
  week: string[][];
  /** "YYYY-MM-DD" */
  closed: string[];
  /** Booking closes this many minutes before a time (Z4). */
  closeBeforeMinutes: number;
};

const KINDS: { id: TestKind; label: string; note?: string }[] = [
  { id: "full", label: "Full mock", note: "All four parts" },
  { id: "listening", label: "Listening" },
  { id: "reading", label: "Reading" },
  { id: "writing", label: "Writing" },
  { id: "speaking", label: "Speaking" },
];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function SettingsView({ initial, save }: { initial: Settings; save: (s: Settings) => Promise<ActionResult> }) {
  const [s, setS] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [newTime, setNewTime] = useState<string[]>(Array(7).fill(""));
  const [newClosed, setNewClosed] = useState("");
  const { msg, say } = useToast();
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);
  const cardDigits = s.card.replace(/\D/g, "");

  const addTime = (d: number) => {
    const v = newTime[d];
    if (!/^\d{2}:\d{2}$/.test(v) || s.week[d].includes(v)) return;
    const week = s.week.map((x, i) => (i === d ? [...x, v].sort() : x));
    setS({ ...s, week });
    setNewTime(newTime.map((x, i) => (i === d ? "" : x)));
  };

  return (
    <>
      <PageHeader title="Settings" description="Prices, payment card and centre times. Students see changes straight away.">
        <Button
          variant="primary"
          disabled={!dirty || busy || cardDigits.length !== 16}
          onClick={async () => {
            setBusy(true);
            try {
              const result = await save(s);
              if (!result.ok) say(result.error, "error");
              else say("Saved.");
            } catch (e) {
              say(e instanceof Error ? e.message : "That didn't save.", "error");
            } finally {
              setBusy(false);
            }
          }}
        >
          <Save />
          Save changes
        </Button>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-zinc-950">Prices</h2>
          <p className="mt-0.5 text-sm text-zinc-500">In so&apos;m, per test.</p>
          <div className="mt-4 divide-y divide-zinc-950/[0.06]">
            {KINDS.map((k) => (
              <label key={k.id} className="flex items-center gap-4 py-2.5">
                <span className="flex-1">
                  <span className="block text-sm font-medium text-zinc-900">{k.label}</span>
                  {k.note ? <span className="block text-[12px] text-zinc-500">{k.note}</span> : null}
                </span>
                <span className="relative">
                  <Input
                    inputMode="numeric"
                    value={s.prices[k.id] ? s.prices[k.id].toLocaleString("en-US").replace(/,/g, " ") : ""}
                    onChange={(e) => setS({ ...s, prices: { ...s.prices, [k.id]: Number(e.target.value.replace(/\D/g, "")) || 0 } })}
                    className="w-36 pr-12 text-right tabular-nums"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-zinc-400">so&apos;m</span>
                </span>
              </label>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-zinc-950">Payment card</h2>
          <p className="mt-0.5 text-sm text-zinc-500">Shown to students on the payment step and in the bot.</p>
          <div className="mt-4">
            <Field label="Card number" hint={cardDigits.length && cardDigits.length !== 16 ? "16 digits." : undefined}>
              <Input
                inputMode="numeric"
                value={cardDigits.replace(/(\d{4})(?=\d)/g, "$1 ")}
                onChange={(e) => setS({ ...s, card: e.target.value.replace(/\D/g, "").slice(0, 16) })}
                placeholder="8600 0000 0000 0000"
                className="font-mono tracking-wider"
              />
            </Field>
            <Field label="Name on card">
              <Input value={s.cardHolder} onChange={(e) => setS({ ...s, cardHolder: e.target.value })} placeholder="As the bank app shows it" />
            </Field>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <h2 className="text-[15px] font-semibold text-zinc-950">Centre times</h2>
          <p className="mt-0.5 text-sm text-zinc-500">The times students can pick each week. Bookings open for the next 14 days.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_180px]">
            <Field label="Address students see">
              <Input value={s.address} onChange={(e) => setS({ ...s, address: e.target.value })} />
            </Field>
            <Field label="Seats per time">
              <Input
                inputMode="numeric"
                value={s.seatsPerTime || ""}
                onChange={(e) => setS({ ...s, seatsPerTime: Number(e.target.value.replace(/\D/g, "")) || 0 })}
              />
            </Field>
          </div>

          <div className="mt-2 divide-y divide-zinc-950/[0.06] rounded-lg ring-1 ring-zinc-950/[0.08]">
            {DAYS.map((day, d) => (
              <div key={day} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className={cn("w-24 text-sm font-medium", s.week[d].length ? "text-zinc-900" : "text-zinc-400")}>{day}</span>
                <div className="flex flex-1 flex-wrap items-center gap-1.5">
                  {s.week[d].length === 0 ? <span className="text-[13px] text-zinc-400">Closed</span> : null}
                  {s.week[d].map((tm) => (
                    <span key={tm} className="inline-flex h-7 items-center gap-1 rounded-md bg-blue-50 pl-2 pr-1 text-[13px] font-medium tabular-nums text-blue-800 ring-1 ring-inset ring-blue-600/15">
                      {tm}
                      <button
                        type="button"
                        aria-label={`Remove ${tm}`}
                        onClick={() => setS({ ...s, week: s.week.map((x, i) => (i === d ? x.filter((y) => y !== tm) : x)) })}
                        className="grid size-5 place-items-center rounded hover:bg-blue-100"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <Input
                    type="time"
                    value={newTime[d]}
                    onChange={(e) => setNewTime(newTime.map((x, i) => (i === d ? e.target.value : x)))}
                    onKeyDown={(e) => e.key === "Enter" && addTime(d)}
                    className="w-28"
                  />
                  <Button aria-label={`Add a time on ${day}`} onClick={() => addTime(d)} disabled={!newTime[d]}>
                    <Plus />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5">
            <p className="text-sm font-medium text-zinc-900">Closed days</p>
            <p className="text-[13px] text-zinc-500">Holidays and days off. No one can book these.</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {s.closed.map((c) => (
                <span key={c} className="inline-flex h-7 items-center gap-1 rounded-md bg-zinc-100 pl-2 pr-1 text-[13px] font-medium tabular-nums text-zinc-700">
                  {c}
                  <button
                    type="button"
                    aria-label={`Open ${c} again`}
                    onClick={() => setS({ ...s, closed: s.closed.filter((x) => x !== c) })}
                    className="grid size-5 place-items-center rounded hover:bg-zinc-200"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              <Input type="date" value={newClosed} onChange={(e) => setNewClosed(e.target.value)} className="w-40" />
              <Button
                disabled={!newClosed || s.closed.includes(newClosed)}
                onClick={() => {
                  setS({ ...s, closed: [...s.closed, newClosed].sort() });
                  setNewClosed("");
                }}
              >
                <Plus />
                Close this day
              </Button>
            </div>
          </div>
        </Card>
      </div>
      <Toast message={msg} />
    </>
  );
}
