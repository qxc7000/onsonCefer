"use client";
// Teachers: exactly two slots, Writing and Speaking. One teacher each.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button, Card, Field, Input, PageHeader, Toast } from "./ui";
import type { TeacherSlot } from "./types";

type Slot = "W" | "S";
const SLOT_NAME: Record<Slot, string> = { W: "Writing teacher", S: "Speaking teacher" };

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
  /** Where "Waiting" links to for each section, e.g. "/admin/mark/writing". */
  markingHref?: Partial<Record<Slot, string>>;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Slot | null>(null);
  const [shown, setShown] = useState<{ slot: Slot; password: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const say = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 2600);
  };

  return (
    <>
      <PageHeader title="Teachers" />
      <p className="-mt-2 mb-4 text-zinc-500">
        One teacher per section. Each one sees only their own section&apos;s work, and sees candidate numbers, not names.
      </p>
      <div className="grid grid-cols-2 gap-4 max-md:grid-cols-1">
        {(["W", "S"] as Slot[]).map((k) => {
          const t = teachers[k];
          return (
            <Card key={k} className="p-[18px]">
              <div className="text-xs text-zinc-500">{SLOT_NAME[k]}</div>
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
                      say(e instanceof Error ? e.message : "Couldn't save");
                    }
                  }}
                />
              ) : t ? (
                <>
                  <h3 className="mt-0.5 text-[15px] font-semibold">{t.name}</h3>
                  <div className="text-xs text-zinc-500">
                    Login: {t.login} ·{" "}
                    {markingHref?.[k] ? <a className="hover:underline" href={markingHref[k]}>{t.waiting} waiting to be marked</a> : `${t.waiting} waiting to be marked`}
                  </div>
                  {shown?.slot === k ? <PasswordNote password={shown.password} onDone={() => setShown(null)} /> : null}
                  <div className="mt-3.5 flex gap-2">
                    <Button size="sm" onClick={() => setEditing(k)}>Change teacher</Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        try {
                          const r = await actions.resetPassword(k);
                          setShown({ slot: k, password: r.password });
                        } catch (e) {
                          say(e instanceof Error ? e.message : "Couldn't reset");
                        }
                      }}
                    >
                      Reset password
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="mt-0.5 text-[15px] font-semibold text-zinc-500">No teacher yet</h3>
                  <Button variant="primary" size="sm" className="mt-3" onClick={() => setEditing(k)}>
                    <Plus size={14} />Add teacher
                  </Button>
                </>
              )}
            </Card>
          );
        })}
      </div>
      <Toast message={toast} />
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
      className="mt-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim() || !login.trim()) return;
        setBusy(true);
        await onSave(name.trim(), login.trim());
        setBusy(false);
      }}
    >
      <Field label="Full name"><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
      <Field label="Login" hint={initial ? "Saving creates a new account. The old teacher can no longer log in; their past marks stay theirs." : undefined}>
        <Input value={login} onChange={(e) => setLogin(e.target.value)} autoCapitalize="none" />
      </Field>
      <div className="mt-4 flex justify-end gap-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant="primary" type="submit" disabled={busy || !name.trim() || !login.trim()}>Save</Button>
      </div>
    </form>
  );
}

function PasswordNote({ password, onDone }: { password: string; onDone: () => void }) {
  return (
    <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-[13px] text-amber-800">
      <div>Password, shown once. Give it to the teacher:</div>
      <div className="my-1.5 font-mono text-base font-semibold tracking-wide text-zinc-900">{password}</div>
      <button type="button" onClick={onDone} className="text-xs font-medium underline">I&apos;ve saved it</button>
    </div>
  );
}
