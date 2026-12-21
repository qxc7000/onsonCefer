import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarClock, CheckCircle2, CreditCard, Inbox, PenLine } from "lucide-react";
import { Badge, Button, Card, Empty, PageHeader } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import { today } from "@/lib/admin/today";
import { markBotPicturesDone } from "./actions";

export const metadata: Metadata = { title: "Today — CeferMock" };
export const dynamic = "force-dynamic";

/**
 * The owner's first screen.
 *
 * /admin used to be a door that bounced straight to Sittings — a list of
 * everyone who has ever sat a mock, which on a normal morning is the
 * least useful page in the panel. The three things that actually need a
 * person are here: a payment to check, somebody coming in at two
 * o'clock, and a Writing paper waiting to be marked.
 *
 * The checklist below them is for the weeks before any of that: it says
 * what is still missing before the site can sell anything at all.
 */
export default async function TodayPage() {
  const { toCheck, waiting, seats, marking, checklist } = await today();
  const left = checklist.filter((item) => !item.done).length;

  return (
    <>
      <PageHeader title="Today" description="Payments, the centre, and what is waiting to be marked." />

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ---- payments ---- */}
        <Card>
          <Head icon={<CreditCard />} title="Payments to check" count={toCheck} href="/admin/bookings" />
          {waiting.length === 0 ? (
            <Empty icon={<Inbox />} title="Nothing waiting">
              Payments appear here the moment a screenshot arrives.
            </Empty>
          ) : (
            <ul className="divide-y divide-zinc-950/[0.06]">
              {waiting.map((w) => (
                <li key={w.code} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-950">{w.name}</p>
                    <p className="text-[13px] text-zinc-500">
                      {w.kind} · <code className="font-mono text-[12px]">{w.code}</code>
                    </p>
                  </div>
                  <span className="text-[13px] tabular-nums text-zinc-400">{w.when}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* ---- the centre, today ---- */}
        <Card>
          <Head icon={<CalendarClock />} title="At the centre today" count={seats.length} href="/admin/bookings" />
          {seats.length === 0 ? (
            <Empty icon={<CalendarClock />} title="Nobody booked in today">
              Confirmed centre bookings for today show up here.
            </Empty>
          ) : (
            <ul className="divide-y divide-zinc-950/[0.06]">
              {seats.map((s, i) => (
                <li key={`${s.time}-${i}`} className="flex items-center gap-3 px-5 py-3">
                  <span className="w-12 shrink-0 text-sm font-semibold tabular-nums text-zinc-950">{s.time}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-950">{s.name}</p>
                    <p className="text-[13px] text-zinc-500">{s.test}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* ---- marking ---- */}
        <Card>
          <Head icon={<PenLine />} title="Waiting to be marked" count={marking.reduce((n, m) => n + m.count, 0)} />
          {marking.length === 0 ? (
            <Empty icon={<CheckCircle2 />} title="Nothing to mark">
              Writing and Speaking arrive here once a sitting is handed in.
            </Empty>
          ) : (
            <ul className="divide-y divide-zinc-950/[0.06]">
              {marking.map((m) => (
                <li key={m.skill} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex-1 text-sm font-medium text-zinc-950">{m.skill}</span>
                  <Badge tone="action">{m.count}</Badge>
                  <Link
                    href={`/teach/mark/${m.skill.toLowerCase()}`}
                    className="text-[13px] font-medium text-zinc-500 hover:text-zinc-900"
                  >
                    Mark
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* ---- setup ---- */}
        <Card>
          <Head icon={<CheckCircle2 />} title="Setup" count={left} countLabel={left === 0 ? "ready" : "left"} />
          <ul className="divide-y divide-zinc-950/[0.06]">
            {checklist.map((item) => (
              <li key={item.id} className="flex items-start gap-3 px-5 py-3">
                <span
                  className={cn(
                    "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ring-1 ring-inset",
                    item.done ? "bg-blue-600 text-white ring-blue-600" : "bg-white text-transparent ring-zinc-950/20",
                  )}
                >
                  <CheckCircle2 className="size-3.5" strokeWidth={3} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm", item.done ? "text-zinc-500 line-through" : "font-medium text-zinc-950")}>
                    {item.label}
                  </p>
                  {item.note ? <p className="mt-0.5 text-[13px] text-zinc-500">{item.note}</p> : null}
                </div>
                {item.done ? null : item.href ? (
                  <Link href={item.href} className="shrink-0 text-[13px] font-medium text-blue-600 hover:text-blue-700">
                    Fix
                  </Link>
                ) : (
                  // The one nobody can check for the owner: Telegram does
                  // not hand out a bot's pictures, so this is their word.
                  <form action={markBotPicturesDone}>
                    <Button type="submit" size="sm">
                      Done
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

function Head({
  icon,
  title,
  count,
  countLabel,
  href,
}: {
  icon: React.ReactNode;
  title: string;
  count: number;
  countLabel?: string;
  href?: string;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-zinc-950/[0.06] px-5 py-3.5">
      <span className="grid size-7 place-items-center rounded-lg bg-zinc-50 text-zinc-500 ring-1 ring-inset ring-zinc-950/[0.06] [&_svg]:size-4">
        {icon}
      </span>
      <h2 className="flex-1 text-sm font-semibold text-zinc-950">{title}</h2>
      <span className="text-[13px] tabular-nums text-zinc-500">
        {count}
        {countLabel ? ` ${countLabel}` : ""}
      </span>
      {href ? (
        <Link href={href} className="text-zinc-400 hover:text-zinc-900">
          <ArrowRight className="size-4" />
        </Link>
      ) : null}
    </div>
  );
}
