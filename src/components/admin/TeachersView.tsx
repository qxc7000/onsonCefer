"use client";
// Teachers: exactly two slots, Writing and Speaking. One teacher each.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, Mic, PenLine, Plus, UserRoundCog } from "lucide-react";
import { Avatar, Badge, Button, Card, Field, Input, PageHeader, Toast, useToast } from "./ui";
import type { TeacherSlot } from "./types";

type Slot = "W" | "S";
const SLOT: Record<Slot, { name: string; icon: typeof PenLine }> = {
  W: { name: "Writing teacher", icon: PenLine },
  S: { name: "Speaking teacher", icon: Mic },
};

export type TeachersActions = {
  /** Creates the account (deactivating the old one if any) and returns the one-time password. */
  saveTeacher: (section: Slot, name: string, login: string) => Promise<{ password: string }>;
  resetPassword: (section: Slot) => Promise<{ password: string }>;
};

export function TeachersView({
  teachers,
  actions,
  markingHref,
}: {
  teachers: Record<Slot, TeacherSlot>;
  actions: TeachersActions;
  /** Where "waiting" links to for each section, e.g. "/admin/mark/writing". */
  markingHref?: Partial<Record<Slot, string>>;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Slot | null>(null);
  const [shown, setShown] = useState<{ slot: Slot; password: string } | null>(null);
  const { msg, say } = useToast();

  return (
    <>
      <PageHeader title="Teachers" description="One teacher per section. Each sees only their own section's work, by candidate number, never by name." />
      <div className="grid grid-cols-2 gap-5 max-lg:grid-cols-1">
        {(["W", "S"] as Slot[]).map((k) => {
          const t = teachers[k];
          const Icon = SLOT[k].icon;
          return (
            <Card key={k} className="overflow-hidden">
              <div className="flex items-center gap-2.5 border-b border-zinc-950/[0.06] bg-zinc-50/70 px-5 py-3">
                <Icon className="size-4 text-zinc-400" />
                <span className="text-sm font-medium text-zinc-700">{SLOT[k].name}</span>
                <span className="flex-1" />
                {t ? <Badge tone="done" dot>Active</Badge> : <Badge tone="muted">Empty</Badge>}
              </div>
              <div className="p-5">
                {editing === k ? (
                  <EditForm
                    initial={t}
                    onCancel={() => setEditing(null)}
                    onSave={async (name, login) => {
                      try {
                        const r = await actions.saveTeacher(k, name, login);
                        setEditing(null);
                        router.refresh();
                        setShown({ slot: k, password: r.password });
                        say("Teacher saved");
                      } catch (e) {
                        say(e instanceof Error ? e.message : "Couldn't save", "error");
                      }
                    }}
                  />
                ) : t ? (
                  <>
                    <div className="flex items-center gap-3">
                      <Avatar name={t.name} className="size-10 text-sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-base font-semibold text-zinc-950">{t.name}</div>
                        <div className="text-[13px] text-zinc-500">Login <span className="font-mono text-zinc-700">{t.login}</span></div>
                      </div>
                      {markingHref?.[k] ? (
                        <a href={markingHref[k]} className="rounded-lg px-2 py-1 text-right outline-none hover:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-blue-500/40">
                          <div className="text-xl font-semibold tabular-nums text-zinc-950">{t.waiting}</div>
                          <div className="text-xs text-zinc-500">waiting</div>
                        </a>
                      ) : (
                        <div className="text-right">
                          <div className="text-xl font-semibold tabular-nums text-zinc-950">{t.waiting}</div>
                          <div className="text-xs text-zinc-500">waiting</div>
                        </div>
                      )}
                    </div>
                    {shown?.slot === k ? <PasswordNote password={shown.password} onDone={() => setShown(null)} say={say} /> : null}
                    <div className="mt-5 flex gap-2">
                      <Button size="sm" onClick={() => setEditing(k)}><UserRoundCog />Change teacher</Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          try {
                            const r = await actions.resetPassword(k);
                            setShown({ slot: k, password: r.password });
                          } catch (e) {
                            say(e instanceof Error ? e.message : "Couldn't reset", "error");
                          }
                        }}
                      >
                        <KeyRound />Reset password
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-start">
                    <p className="text-sm text-zinc-500">No one marks {k === "W" ? "Writing" : "Speaking"} yet. Work waits in the queue until you add a teacher.</p>
                    <Button variant="primary" size="sm" className="mt-4" onClick={() => setEditing(k)}><Plus />Add teacher</Button>
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>
      <Toast message={msg} />
    </>
  );
}

function EditForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: TeacherSlot;
  onSave: (name: string, login: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [login, setLogin] = useState(initial?.login ?? "");
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim() || !login.trim()) return;
        setBusy(true);
        await onSave(name.trim(), login.trim());
        setBusy(false);
      }}
    >
      <Field label="Full name"><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="e.g. Dilnoza Yusupova" /></Field>
      <Field label="Login" hint={initial ? "Saving creates a new account. The old teacher can no longer log in; their past marks stay theirs." : "They sign in with this and a password you'll see once."}>
        <Input value={login} onChange={(e) => setLogin(e.target.value)} autoCapitalize="none" spellCheck={false} placeholder="e.g. dilnoza" />
      </Field>
      <div className="mt-5 flex justify-end gap-2">
        <Button size="sm" onClick={onCancel}>Cancel</Button>
        <Button variant="primary" size="sm" type="submit" disabled={busy || !name.trim() || !login.trim()}>Save teacher</Button>
      </div>
    </form>
  );
}

function PasswordNote({ password, onDone, say }: { password: string; onDone: () => void; say: (m: string) => void }) {
  return (
    <div className="mt-4 rounded-xl bg-amber-50 p-4 ring-1 ring-inset ring-amber-600/20">
      <div className="text-[13px] font-medium text-amber-900">Password · shown once</div>
      <p className="mt-0.5 text-xs text-amber-800/80">Give it to the teacher now. It can&apos;t be shown again.</p>
      <div className="mt-3 flex items-center gap-2">
        <code className="flex h-9 flex-1 items-center rounded-lg bg-white px-3 font-mono text-[15px] font-semibold tracking-wider text-zinc-950 ring-1 ring-inset ring-amber-600/20">
          {password}
        </code>
        <Button
          size="icon"
          aria-label="Copy password"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(password);
              say("Password copied");
            } catch {
              /* clipboard blocked; the password is still visible */
            }
          }}
        >
          <Copy />
        </Button>
      </div>
      <button type="button" onClick={onDone} className="mt-3 text-xs font-medium text-amber-900 underline underline-offset-2">I&apos;ve saved it</button>
    </div>
  );
}
