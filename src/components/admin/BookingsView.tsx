"use client";

// /admin/bookings: every booking, newest first. "To check" holds the payment
// screenshots (from the website or the bot): check the bank card, then
// Confirm (the test opens and the bot tells the student) or Reject with a
// reason (the bot tells them that too). "Paid in cash" confirms a booking
// without a screenshot. Super admin only: screenshots can show card details.
import { useMemo, useState } from "react";
import { Banknote, Building2, Check, House, ImageOff, Phone, X } from "lucide-react";
import { Badge, Button, Card, Empty, Field, Input, PageHeader, Segmented, Select, Toast, cn, useToast } from "@/components/admin/ui";
import { useReveal } from "@/components/ui/reveal";
import type { ActionResult } from "@/lib/admin/result";

export type BookingRow = {
  id: string;
  code: string;
  student: { id: string; name: string; username: string | null; phone: string };
  /** "Full mock · Mock 1" */
  test: string;
  place: "centre" | "online";
  /** Formatted centre time, e.g. "Fri 19 Dec, 14:00". Null online. */
  slot: string | null;
  /** Formatted amount, e.g. "80 000 so'm". */
  price: string;
  /** When the screenshot came, formatted. Null while waiting for payment. */
  sentAt: string | null;
  /** "Website" or "Bot". */
  via: string | null;
  screenshotUrl: string | null;
  status: "checking" | "awaiting" | "confirmed" | "rejected";
  reason?: string;
  /** "Confirmed by Ikrom · 17 Dec 12:40" / "Paid in cash · …" */
  decided?: string;
};

export type BookingActions = {
  confirm: (id: string) => Promise<ActionResult>;
  reject: (id: string, reason: string) => Promise<ActionResult>;
  /** Cash taken for a booking that's waiting for payment. */
  paidInCash: (id: string) => Promise<ActionResult>;
  /** A walk-in who paid cash: make a confirmed centre booking for them. */
  paidAtDesk: (studentId: string, testId: string) => Promise<ActionResult>;
};

/** Everyone who has logged in with Telegram, and every test for sale. For "Paid at desk". */
export type DeskOptions = {
  students: { id: string; name: string; username: string | null }[];
  tests: { id: string; title: string; price: string }[];
};

const REASONS = ["The amount doesn't match", "We can't find this payment", "The screenshot isn't clear", "Wrong card"];

export function BookingsView({ rows, actions, desk }: { rows: BookingRow[]; actions: BookingActions; desk: DeskOptions }) {
  const [deskOpen, setDeskOpen] = useState(false);
  const [who, setWho] = useState("");
  const [studentId, setStudentId] = useState<string | null>(null);
  const [testId, setTestId] = useState("");
  const matches = useMemo(() => {
    const q = who.trim().toLowerCase().replace(/^@/, "");
    if (!q) return [];
    return desk.students.filter((s) => s.name.toLowerCase().includes(q) || (s.username ?? "").toLowerCase().includes(q)).slice(0, 6);
  }, [who, desk.students]);
  const pickedStudent = desk.students.find((s) => s.id === studentId) ?? null;
  const pickedTest = desk.tests.find((t) => t.id === testId) ?? null;
  const [tab, setTab] = useState<BookingRow["status"]>("checking");
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [zoom, setZoom] = useState<string | null>(null);
  const lightbox = useReveal(zoom !== null);
  const { msg, say } = useToast();

  const counts = useMemo(
    () => ({
      checking: rows.filter((r) => r.status === "checking").length,
      awaiting: rows.filter((r) => r.status === "awaiting").length,
    }),
    [rows],
  );
  const list = rows.filter((r) => r.status === tab);

  /**
   * The toast says what actually happened.
   *
   * These actions used to return silently when the move was refused, and
   * the screen said "Confirmed. The student was told." regardless — so a
   * walk-in that made nothing still read "Booked and paid".
   */
  async function run(id: string, fn: () => Promise<ActionResult>, ok: string): Promise<boolean> {
    setBusy(id);
    try {
      const result = await fn();
      if (!result.ok) {
        say(result.error, "error");
        return false;
      }
      say(ok);
      setRejecting(null);
      setReason("");
      return true;
    } catch (e) {
      say(e instanceof Error ? e.message : "That didn't work.", "error");
      return false;
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader title="Bookings" description="Check each screenshot against the card, then confirm or reject. The bot tells the student either way.">
        <Button onClick={() => setDeskOpen((v) => !v)}>
          <Banknote />
          Walk-in, paid cash
        </Button>
      </PageHeader>
      <div className="mb-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "checking", label: `To check · ${counts.checking}` },
            { value: "awaiting", label: `Waiting for payment · ${counts.awaiting}` },
            { value: "confirmed", label: "Confirmed" },
            { value: "rejected", label: "Rejected" },
          ]}
        />
      </div>

      {deskOpen ? (
        <Card className="mb-4 p-5">
          <p className="text-[15px] font-semibold text-zinc-950">Walk-in, paid cash</p>
          <p className="mt-0.5 text-sm text-zinc-500">Only after you have the money. Makes a confirmed centre booking. The student must have logged in with Telegram once.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Student">
              {pickedStudent ? (
                <div className="flex h-9 items-center justify-between rounded-lg bg-zinc-50 px-3 text-sm ring-1 ring-inset ring-zinc-950/10">
                  <span className="truncate">
                    <b className="font-medium text-zinc-950">{pickedStudent.name}</b>
                    {pickedStudent.username ? <span className="text-zinc-500"> @{pickedStudent.username}</span> : null}
                  </span>
                  <button type="button" onClick={() => setStudentId(null)} className="text-[13px] font-medium text-zinc-500 hover:text-zinc-900">
                    Change
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Input value={who} onChange={(e) => setWho(e.target.value)} placeholder="Name or @username" />
                  {matches.length ? (
                    <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-lg bg-white shadow-lg ring-1 ring-zinc-950/10">
                      {matches.map((m) => (
                        <li key={m.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setStudentId(m.id);
                              setWho("");
                            }}
                            className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-zinc-50"
                          >
                            <span className="font-medium text-zinc-900">{m.name}</span>
                            {m.username ? <span className="text-zinc-500">@{m.username}</span> : null}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              )}
            </Field>
            <Field label="Test" hint={pickedTest ? `Price: ${pickedTest.price}` : undefined}>
              <Select value={testId} onChange={(e) => setTestId(e.target.value)}>
                <option value="">Choose a test…</option>
                {desk.tests.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeskOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!studentId || !testId || busy === "desk"}
              onClick={() =>
                void run(
                  "desk",
                  () => actions.paidAtDesk(studentId as string, testId),
                  "Booked and paid. The student was told.",
                ).then((done) => {
                  if (!done) return;
                  setStudentId(null);
                  setTestId("");
                  setDeskOpen(false);
                })
              }
            >
              <Check />
              Mark paid
            </Button>
          </div>
        </Card>
      ) : null}

      {list.length === 0 ? (
        <Card>
          <Empty icon={<Check />} title={tab === "checking" ? "Nothing to check" : "Nothing here"}>
            {tab === "checking" ? "New screenshots from the website and the bot appear here." : null}
          </Empty>
        </Card>
      ) : (
        <div className="grid gap-3">
          {list.map((r) => (
            <Card key={r.id} className="flex flex-col gap-4 p-4 sm:flex-row">
              <button
                type="button"
                onClick={() => r.screenshotUrl && setZoom(r.screenshotUrl)}
                className="relative h-40 w-full shrink-0 overflow-hidden rounded-lg bg-zinc-100 ring-1 ring-zinc-950/10 sm:w-32"
                aria-label="Open the screenshot"
              >
                {r.screenshotUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- served by the app, not a build-time asset
                  <img src={r.screenshotUrl} alt="Payment screenshot" className="size-full object-cover object-top" />
                ) : (
                  <span className="grid size-full place-items-center text-zinc-400">
                    <ImageOff className="size-5" />
                  </span>
                )}
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[15px] font-semibold text-zinc-950">{r.student.name}</span>
                  {r.student.username ? <span className="text-sm text-zinc-500">@{r.student.username}</span> : null}
                  <Badge
                    tone={r.status === "checking" ? "action" : r.status === "confirmed" ? "done" : r.status === "rejected" ? "danger" : "muted"}
                    dot
                  >
                    {r.status === "checking" ? "To check" : r.status === "confirmed" ? "Confirmed" : r.status === "rejected" ? "Rejected" : "Waiting for payment"}
                  </Badge>
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-zinc-600">
                  <a href={`tel:${r.student.phone}`} className="inline-flex items-center gap-1.5 tabular-nums hover:text-zinc-950">
                    <Phone className="size-3.5 text-zinc-400" />
                    {r.student.phone}
                  </a>
                  <span className="inline-flex items-center gap-1.5">
                    {r.place === "centre" ? <Building2 className="size-3.5 text-zinc-400" /> : <House className="size-3.5 text-zinc-400" />}
                    {r.place === "centre" ? `Centre${r.slot ? ` · ${r.slot}` : ""}` : "Online"}
                  </span>
                </p>
                <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-zinc-500">Test</dt>
                    <dd className="truncate font-medium text-zinc-900">{r.test}</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Should be</dt>
                    <dd className="font-semibold tabular-nums text-zinc-950">{r.price}</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Code</dt>
                    <dd className="font-mono font-semibold text-zinc-900">{r.code}</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Sent</dt>
                    <dd className="text-zinc-900">{r.sentAt ? `${r.sentAt}${r.via ? ` · ${r.via}` : ""}` : "—"}</dd>
                  </div>
                </dl>
                {r.reason ? <p className="mt-2 text-sm text-red-700">Reason: {r.reason}</p> : null}
                {r.decided ? <p className="mt-1 text-[13px] text-zinc-500">{r.decided}</p> : null}

                {r.status === "awaiting" ? (
                  <div className="mt-3">
                    <Button disabled={busy === r.id} onClick={() => void run(r.id, () => actions.paidInCash(r.id), "Marked paid in cash. The student was told.")}>
                      <Banknote />
                      Paid in cash
                    </Button>
                  </div>
                ) : null}
                {r.status === "checking" ? (
                  rejecting === r.id ? (
                    <div className="mt-3 rounded-lg bg-zinc-50 p-3 ring-1 ring-inset ring-zinc-950/[0.06]">
                      <div className="flex flex-wrap gap-1.5">
                        {REASONS.map((x) => (
                          <button
                            key={x}
                            type="button"
                            onClick={() => setReason(x)}
                            className={cn(
                              "rounded-md px-2 py-1 text-[12px] font-medium ring-1 ring-inset transition-colors",
                              reason === x ? "bg-zinc-900 text-white ring-zinc-900" : "bg-white text-zinc-700 ring-zinc-950/10 hover:bg-zinc-100",
                            )}
                          >
                            {x}
                          </button>
                        ))}
                      </div>
                      <div className="mt-2 flex gap-2">
                        <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason the student will see" className="flex-1" />
                        <Button variant="ghost" onClick={() => setRejecting(null)}>
                          Cancel
                        </Button>
                        <Button
                          variant="primary"
                          className="bg-red-600 ring-red-700/60 hover:bg-red-600/90"
                          disabled={!reason.trim() || busy === r.id}
                          onClick={() => void run(r.id, () => actions.reject(r.id, reason.trim()), "Rejected. The student was told.")}
                        >
                          Reject
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex gap-2">
                      <Button
                        variant="primary"
                        disabled={busy === r.id}
                        onClick={() => void run(r.id, () => actions.confirm(r.id), "Confirmed. The student was told.")}
                      >
                        <Check />
                        Confirm
                      </Button>
                      <Button disabled={busy === r.id} onClick={() => setRejecting(r.id)}>
                        <X />
                        Reject
                      </Button>
                    </div>
                  )
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}

      {lightbox.rendered ? (
        <div
          className="ui-backdrop fixed inset-0 z-50 grid place-items-center bg-zinc-950/70 p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Payment screenshot"
          onClick={() => setZoom(null)}
          {...lightbox.props}
        >
          {zoom ? (
            // eslint-disable-next-line @next/next/no-img-element -- served by the app
            <img
              src={zoom}
              alt="Payment screenshot"
              className="ui-pop max-h-[85vh] max-w-full rounded-xl shadow-2xl"
              data-state={lightbox.props["data-state"]}
            />
          ) : null}
        </div>
      ) : null}

      <Toast message={msg} />
    </>
  );
}
