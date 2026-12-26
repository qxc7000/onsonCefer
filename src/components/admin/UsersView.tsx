"use client";

// /admin/users: everyone who has logged in with Telegram, and /admin/users/[id]:
// one person, with their bookings and results. Super admin only.
import Link from "next/link";
import type { ActionResult } from "@/lib/admin/result";
import { useMemo, useState } from "react";
import { ChevronRight, Gift, Phone, Search, Send, Users } from "lucide-react";
import { Avatar, Badge, Button, Card, Empty, Input, PageHeader, Segmented, Toast, cn, useToast } from "@/components/admin/ui";

export type UserRow = {
  id: string;
  name: string;
  username: string | null;
  phone: string | null;
  /** "17 Dec 2026" */
  joined: string;
  lang: "uz" | "en";
  bookings: number;
  /** "Reading 28/35 · B2", or null */
  lastResult: string | null;
  teacher: boolean;
};

export function UsersView({ rows }: { rows: UserRow[] }) {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"all" | "booked" | "teachers">("all");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/^@/, "");
    return rows.filter(
      (r) =>
        (tab === "all" || (tab === "booked" && r.bookings > 0) || (tab === "teachers" && r.teacher)) &&
        (!s || r.name.toLowerCase().includes(s) || (r.username ?? "").toLowerCase().includes(s) || (r.phone ?? "").replace(/\D/g, "").includes(s.replace(/\D/g, "") || "§")),
    );
  }, [rows, q, tab]);

  return (
    <>
      <PageHeader title="Users" description={`${rows.length} people have logged in with Telegram.`}>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, @username or phone" className="pl-9" />
        </div>
      </PageHeader>
      <div className="mb-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: `All · ${rows.length}` },
            { value: "booked", label: `Booked · ${rows.filter((r) => r.bookings > 0).length}` },
            { value: "teachers", label: `Teachers · ${rows.filter((r) => r.teacher).length}` },
          ]}
        />
      </div>

      <Card className="overflow-hidden">
        {list.length === 0 ? (
          <Empty icon={<Users />} title="No one found">
            Try another name, or clear the search.
          </Empty>
        ) : (
          <table className="w-full text-sm">
            <thead className="hidden border-b border-zinc-950/[0.06] bg-zinc-50/60 text-left text-[12px] font-medium text-zinc-500 md:table-header-group">
              <tr>
                <th className="px-4 py-2.5 font-medium">User</th>
                <th className="px-4 py-2.5 font-medium">Phone</th>
                <th className="px-4 py-2.5 font-medium">Bookings</th>
                <th className="px-4 py-2.5 font-medium">Last result</th>
                <th className="px-4 py-2.5 font-medium">Joined</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-950/[0.06]">
              {list.map((r) => (
                <tr key={r.id} className="group relative hover:bg-zinc-50/70">
                  <td className="px-4 py-3">
                    <Link href={`/admin/users/${r.id}`} className="flex items-center gap-3 after:absolute after:inset-0">
                      <Avatar name={r.name} className="size-8 shrink-0" />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 font-medium text-zinc-950">
                          <span className="truncate">{r.name}</span>
                          {r.teacher ? <Badge tone="done">Teacher</Badge> : null}
                          <span className="text-[11px] font-semibold uppercase text-zinc-400">{r.lang}</span>
                        </span>
                        <span className="block text-[13px] text-zinc-500">{r.username ? `@${r.username}` : "no username"}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="hidden px-4 py-3 tabular-nums text-zinc-700 md:table-cell">{r.phone ?? <span className="text-zinc-400">—</span>}</td>
                  <td className="hidden px-4 py-3 tabular-nums text-zinc-700 md:table-cell">{r.bookings || <span className="text-zinc-400">0</span>}</td>
                  <td className="hidden px-4 py-3 text-zinc-700 md:table-cell">{r.lastResult ?? <span className="text-zinc-400">—</span>}</td>
                  <td className="hidden px-4 py-3 text-zinc-500 md:table-cell">{r.joined}</td>
                  <td className="px-3 py-3">
                    <ChevronRight className="size-4 text-zinc-300 group-hover:text-zinc-500" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}

/* ------------------------------------------------------------- one user -- */

export type UserBooking = {
  id: string;
  code: string;
  test: string;
  /** "Centre · Fri 19 Dec, 14:00" or "Online" */
  where: string;
  price: string;
  date: string;
  status: "awaiting" | "checking" | "rejected" | "confirmed" | "in_progress" | "marking" | "done";
  /** True once the attempt has been used (handed in). Then "Give one more try" shows. */
  used: boolean;
  /** "Extra try given by Ikrom · 18 Dec" */
  note?: string;
};
export type UserResult = { id: string; test: string; date: string; score: string | null; level: string | null };
export type UserDetailData = {
  id: string;
  name: string;
  username: string | null;
  phone: string | null;
  joined: string;
  lang: "uz" | "en";
  teacher: boolean;
  bookings: UserBooking[];
  results: UserResult[];
};

const STATUS: Record<UserBooking["status"], [string, "action" | "done" | "danger" | "muted" | "solid" | "neutral"]> = {
  awaiting: ["Waiting for payment", "muted"],
  checking: ["To check", "action"],
  rejected: ["Rejected", "danger"],
  confirmed: ["Booked", "done"],
  in_progress: ["In progress", "done"],
  marking: ["Being marked", "neutral"],
  done: ["Result ready", "solid"],
};

export function UserDetail({ user, giveRetry }: { user: UserDetailData; giveRetry: (bookingId: string) => Promise<ActionResult> }) {
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { msg, say } = useToast();

  return (
    <>
      <Link href="/admin/users" className="text-[13px] font-medium text-zinc-500 hover:text-zinc-900">
        ← Users
      </Link>
      <Card className="mt-3 flex flex-wrap items-center gap-4 p-5">
        <Avatar name={user.name} className="size-14 text-base" />
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-[-0.01em] text-zinc-950">
            {user.name}
            {user.teacher ? <Badge tone="done">Teacher</Badge> : null}
          </h1>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-zinc-600">
            {user.username ? (
              <a href={`https://t.me/${user.username}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-zinc-950">
                <Send className="size-3.5 text-blue-600" />@{user.username}
              </a>
            ) : (
              <span className="text-zinc-400">no username</span>
            )}
            {user.phone ? (
              <a href={`tel:${user.phone}`} className="inline-flex items-center gap-1.5 tabular-nums hover:text-zinc-950">
                <Phone className="size-3.5 text-zinc-400" />
                {user.phone}
              </a>
            ) : null}
            <span>Joined {user.joined}</span>
            <span className="uppercase">{user.lang}</span>
          </p>
        </div>
        {!user.teacher ? (
          <Link href={`/admin/teachers?add=${user.id}`} className="text-[13px] font-medium text-zinc-600 hover:text-zinc-950">
            Make teacher →
          </Link>
        ) : null}
      </Card>

      <h2 className="mb-3 mt-8 text-[15px] font-semibold text-zinc-950">Bookings</h2>
      <Card className="divide-y divide-zinc-950/[0.06]">
        {user.bookings.length === 0 ? (
          <Empty icon={<Users />} title="No bookings yet" />
        ) : (
          user.bookings.map((b) => (
            <div key={b.id} className="p-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-medium text-zinc-950">{b.test}</span>
                <Badge tone={STATUS[b.status][1]} dot>
                  {STATUS[b.status][0]}
                </Badge>
                <span className="font-mono text-[12px] text-zinc-400">{b.code}</span>
                <span className="flex-1" />
                <span className="text-[13px] tabular-nums text-zinc-500">
                  {b.price} · {b.date}
                </span>
              </div>
              <p className="mt-1 text-[13px] text-zinc-600">{b.where}</p>
              {b.note ? <p className="mt-1 text-[13px] text-blue-700">{b.note}</p> : null}
              {b.used ? (
                asking === b.id ? (
                  <div className={cn("mt-3 rounded-lg bg-amber-50/70 p-3 ring-1 ring-inset ring-amber-600/20")}>
                    <p className="text-[13px] text-amber-900">
                      This gives {user.name} one more free attempt at this test. Use it only when you&apos;ve decided to help — students aren&apos;t told this exists.
                    </p>
                    <div className="mt-2 flex justify-end gap-2">
                      <Button variant="ghost" onClick={() => setAsking(null)}>
                        Cancel
                      </Button>
                      <Button
                        variant="primary"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const result = await giveRetry(b.id);
                            if (!result.ok) {
                              say(result.error, "error");
                            } else {
                              say("Done. The bot told the student.");
                              setAsking(null);
                            }
                          } catch (e) {
                            say(e instanceof Error ? e.message : "That didn't work.", "error");
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        <Gift />
                        Give one more try
                      </Button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setAsking(b.id)} className="mt-2 text-[13px] font-medium text-zinc-500 hover:text-zinc-900">
                    Give one more try…
                  </button>
                )
              ) : null}
            </div>
          ))
        )}
      </Card>

      <h2 className="mb-3 mt-8 text-[15px] font-semibold text-zinc-950">Results</h2>
      <Card className="divide-y divide-zinc-950/[0.06]">
        {user.results.length === 0 ? (
          <Empty icon={<Users />} title="No results yet" />
        ) : (
          user.results.map((r) => (
            <div key={r.id} className="flex items-center gap-4 px-4 py-3 text-sm">
              <span className="min-w-0 flex-1 truncate font-medium text-zinc-950">{r.test}</span>
              <span className="text-zinc-500">{r.date}</span>
              <span className="w-24 text-right font-semibold tabular-nums text-zinc-950">{r.score ?? "Being marked"}</span>
              <span className="w-10 text-right text-[12px] font-semibold text-blue-700">{r.level ?? ""}</span>
            </div>
          ))
        )}
      </Card>
      <Toast message={msg} />
    </>
  );
}
