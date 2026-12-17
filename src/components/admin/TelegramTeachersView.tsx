"use client";

// /admin/teachers: teachers are ordinary Telegram users with a teacher role.
// "Add teacher" lists everyone who has logged in; pick one, choose what they
// do, save. They log in with Telegram like everyone else and see the Teacher
// area. Super admin only. /admin/teachers?add=<userId> opens the dialog with
// that person picked (the link on a user's page).
import { useMemo, useState } from "react";
import { Plus, Search, UserMinus, Users, X } from "lucide-react";
import { Avatar, Badge, Button, Card, Empty, Input, PageHeader, Toast, cn, useToast } from "@/components/admin/ui";
import { useReveal } from "@/components/ui/reveal";

export type Skill = "listening" | "reading" | "writing" | "speaking";
export type TeacherRole = { review: boolean; mark: Skill[] };
export type TeacherRow = { id: string; name: string; username: string | null; since: string } & TeacherRole;
export type Candidate = { id: string; name: string; username: string | null; phone: string | null };

export type TeacherActions = {
  save: (userId: string, role: TeacherRole) => Promise<void>;
  remove: (userId: string) => Promise<void>;
};

const SKILLS: { id: Skill; label: string }[] = [
  { id: "listening", label: "Listening" },
  { id: "reading", label: "Reading" },
  { id: "writing", label: "Writing" },
  { id: "speaking", label: "Speaking" },
];

export function TeachersView({
  teachers,
  candidates,
  initialPick,
  actions,
}: {
  teachers: TeacherRow[];
  /** Everyone who has logged in and isn't a teacher yet. */
  candidates: Candidate[];
  initialPick?: string;
  actions: TeacherActions;
}) {
  const [editing, setEditing] = useState<{ user: Candidate | TeacherRow | null; role: TeacherRole } | null>(
    initialPick ? { user: candidates.find((c) => c.id === initialPick) ?? null, role: { review: true, mark: [] } } : null,
  );
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { msg, say } = useToast();

  /** Who marks each section now (the one-teacher-per-section rule). */
  const markers = useMemo(() => {
    const m: Partial<Record<Skill, string>> = {};
    for (const t of teachers) for (const s of t.mark) m[s] = t.name;
    return m;
  }, [teachers]);

  async function run(fn: () => Promise<void>, ok: string) {
    setBusy(true);
    try {
      await fn();
      say(ok);
      setEditing(null);
      setRemoving(null);
    } catch (e) {
      say(e instanceof Error ? e.message : "That didn't work.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Teachers" description="Teachers log in with Telegram. Pick someone who has logged in, then choose what they do.">
        <Button variant="primary" onClick={() => setEditing({ user: null, role: { review: true, mark: [] } })}>
          <Plus />
          Add teacher
        </Button>
      </PageHeader>

      <Card className="divide-y divide-zinc-950/[0.06]">
        {teachers.length === 0 ? (
          <Empty icon={<Users />} title="No teachers yet">
            Ask the teacher to log in once at the website, then add them here.
          </Empty>
        ) : (
          teachers.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center gap-4 px-4 py-3.5">
              <Avatar name={t.name} className="size-9" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-zinc-950">{t.name}</p>
                <p className="text-[13px] text-zinc-500">
                  {t.username ? `@${t.username}` : "no username"} · since {t.since}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {t.review ? <Badge tone="neutral">Reviews tests</Badge> : null}
                {t.mark.map((s) => (
                  <Badge key={s} tone="done">
                    Marks {SKILLS.find((x) => x.id === s)?.label}
                  </Badge>
                ))}
              </div>
              {removing === t.id ? (
                <div className="flex items-center gap-2">
                  <span className="text-[13px] text-zinc-600">Remove {t.name}?</span>
                  <Button variant="ghost" onClick={() => setRemoving(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    className="bg-red-600 ring-red-700/60 hover:bg-red-600/90"
                    disabled={busy}
                    onClick={() => void run(() => actions.remove(t.id), "Removed. They're a normal user again.")}
                  >
                    Remove
                  </Button>
                </div>
              ) : (
                <div className="flex gap-1">
                  <Button onClick={() => setEditing({ user: t, role: { review: t.review, mark: t.mark } })}>Edit</Button>
                  <Button variant="ghost" aria-label={`Remove ${t.name}`} onClick={() => setRemoving(t.id)}>
                    <UserMinus />
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
      </Card>

      <TeacherDialog
        open={editing !== null}
        value={editing}
        candidates={candidates}
        markers={markers}
        busy={busy}
        onChange={setEditing}
        onClose={() => setEditing(null)}
        onSave={() => {
          if (!editing?.user) return;
          const u = editing.user;
          void run(() => actions.save(u.id, editing.role), `${u.name} is a teacher now. The bot told them.`);
        }}
      />
      <Toast message={msg} />
    </>
  );
}

function TeacherDialog({
  open,
  value,
  candidates,
  markers,
  busy,
  onChange,
  onClose,
  onSave,
}: {
  open: boolean;
  value: { user: Candidate | TeacherRow | null; role: TeacherRole } | null;
  candidates: Candidate[];
  markers: Partial<Record<Skill, string>>;
  busy: boolean;
  onChange: (v: { user: Candidate | TeacherRow | null; role: TeacherRole }) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const r = useReveal(open);
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/^@/, "");
    return candidates.filter((c) => !s || c.name.toLowerCase().includes(s) || (c.username ?? "").toLowerCase().includes(s)).slice(0, 8);
  }, [q, candidates]);
  if (!r.rendered || !value) return null;
  const { user, role } = value;
  const isEdit = user !== null && "since" in user;
  const set = (p: Partial<TeacherRole>) => onChange({ user, role: { ...role, ...p } });

  return (
    <div className="ui-backdrop fixed inset-0 z-50 grid place-items-center bg-zinc-950/40 p-4" {...r.props} onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? "Edit teacher" : "Add teacher"}
        className="ui-pop w-full max-w-lg rounded-2xl bg-white shadow-2xl ring-1 ring-zinc-950/10"
        data-state={open ? "open" : "closed"}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-950/[0.06] px-5 py-4">
          <h2 className="text-[16px] font-semibold text-zinc-950">{isEdit ? "Edit teacher" : "Add teacher"}</h2>
          <Button variant="ghost" aria-label="Close" onClick={onClose}>
            <X />
          </Button>
        </div>

        <div className="p-5">
          <p className="mb-2 text-sm font-medium text-zinc-900">1. Who</p>
          {user ? (
            <div className="flex items-center gap-3 rounded-lg bg-zinc-50 px-3 py-2.5 ring-1 ring-inset ring-zinc-950/[0.06]">
              <Avatar name={user.name} className="size-8" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-zinc-950">{user.name}</p>
                <p className="text-[12px] text-zinc-500">{user.username ? `@${user.username}` : "no username"}</p>
              </div>
              {!isEdit ? (
                <button type="button" onClick={() => onChange({ user: null, role })} className="text-[13px] font-medium text-zinc-500 hover:text-zinc-900">
                  Change
                </button>
              ) : null}
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
                <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search everyone who has logged in" className="pl-9" />
              </div>
              <ul className="mt-2 max-h-64 overflow-y-auto rounded-lg ring-1 ring-zinc-950/[0.08]">
                {list.length === 0 ? (
                  <li className="px-3 py-4 text-center text-[13px] text-zinc-500">
                    Not here? Ask them to log in once at the website — then they&apos;ll appear.
                  </li>
                ) : (
                  list.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => onChange({ user: c, role })}
                        className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-zinc-50"
                      >
                        <Avatar name={c.name} className="size-7" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-zinc-900">{c.name}</span>
                          <span className="block text-[12px] text-zinc-500">
                            {c.username ? `@${c.username}` : "no username"}
                            {c.phone ? ` · ${c.phone}` : ""}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </>
          )}

          <p className="mb-2 mt-6 text-sm font-medium text-zinc-900">2. What they do</p>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg p-3 ring-1 ring-zinc-950/10">
            <input type="checkbox" checked={role.review} onChange={(e) => set({ review: e.target.checked })} className="mt-0.5 size-4 accent-blue-600" />
            <span>
              <span className="block text-sm font-medium text-zinc-900">Review tests</span>
              <span className="block text-[13px] text-zinc-500">Goes through new mocks and marks each part Good or Needs changes.</span>
            </span>
          </label>
          <div className="mt-2 rounded-lg p-3 ring-1 ring-zinc-950/10">
            <span className="block text-sm font-medium text-zinc-900">Mark sections</span>
            <span className="block text-[13px] text-zinc-500">One teacher per section. Picking a section moves it from whoever has it now.</span>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {SKILLS.map((s) => {
                const on = role.mark.includes(s.id);
                const other = markers[s.id] && markers[s.id] !== user?.name ? markers[s.id] : null;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set({ mark: on ? role.mark.filter((x) => x !== s.id) : [...role.mark, s.id] })}
                    className={cn(
                      "rounded-lg px-3 py-2 text-left ring-1 transition",
                      on ? "bg-blue-50 ring-2 ring-blue-600" : "bg-white ring-zinc-950/10 hover:ring-zinc-950/25",
                    )}
                  >
                    <span className="block text-sm font-medium text-zinc-900">{s.label}</span>
                    <span className={cn("block text-[12px]", other && on ? "text-amber-700" : "text-zinc-500")}>{other ? `Now: ${other}` : "Free"}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-zinc-950/[0.06] px-5 py-4">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!user || (!role.review && role.mark.length === 0) || busy} onClick={onSave}>
            {isEdit ? "Save" : "Make teacher"}
          </Button>
        </div>
      </div>
    </div>
  );
}
