import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ClipboardCheck, Coffee, PenLine } from "lucide-react";
import { Badge, Button, Card, Empty, PageHeader } from "@/components/admin/ui";
import { currentStaff } from "@/lib/admin/auth";
import { currentStudentId } from "@/lib/auth/web-session";
import { currentRole } from "@/lib/teach/roles";
import { workFor } from "@/lib/teach/work";

export const metadata: Metadata = {
  title: "Your work — CeferMock",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * A teacher's first screen: one card per thing waiting, and nothing else.
 *
 * The role is checked here and again on every page below it. This is a
 * normal student session with a row saying what they may mark, so the
 * only thing between a student and somebody else's scripts is that check
 * being made every single time.
 */
export default async function TeachPage() {
  const staff = await currentStaff();
  let work;

  if (staff) {
    work = await workFor(null, true);
  } else {
    const studentId = await currentStudentId();
    if (!studentId) redirect("/login?next=%2Fteach");
    const role = await currentRole();
    if (!role) redirect("/");
    work = await workFor(role);
  }

  const cards = [
    {
      href: "/teach/review",
      icon: <ClipboardCheck />,
      title: "Review tests",
      body: "Read a mock the way a student meets it, and say what needs changing.",
      count: work.review,
      unit: work.review === 1 ? "test" : "tests",
    },
    ...work.mark.map((m) => ({
      href: `/teach/mark/${m.skill}`,
      icon: <PenLine />,
      title: `Mark ${m.label}`,
      body: m.skill === "writing" ? "Photographed answer sheets, by candidate number." : "Recorded answers, by candidate number.",
      count: m.count,
      unit: m.count === 1 ? "waiting" : "waiting",
    })),
  ];

  const nothing = cards.every((c) => c.count === 0);

  return (
    <>
      <PageHeader title="Your work" description="What is waiting for you right now." />

      {cards.length === 0 ? (
        <Card>
          <Empty icon={<Coffee />} title="Nothing is yours yet">
            The centre will tell you when you have a section to mark.
          </Empty>
        </Card>
      ) : nothing ? (
        <Card>
          <Empty icon={<Coffee />} title="All caught up">
            Nothing is waiting. Work appears here the moment it arrives.
          </Empty>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {cards.map((c) => (
            <Card key={c.href} className="flex flex-col p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-lg bg-zinc-50 text-zinc-500 ring-1 ring-inset ring-zinc-950/[0.06] [&_svg]:size-4">
                  {c.icon}
                </span>
                <h2 className="flex-1 text-sm font-semibold text-zinc-950">{c.title}</h2>
                {c.count > 0 ? (
                  <Badge tone="action">
                    {c.count} {c.unit}
                  </Badge>
                ) : (
                  <Badge tone="muted">None</Badge>
                )}
              </div>
              <p className="mt-2 flex-1 text-[13px] leading-relaxed text-zinc-500">{c.body}</p>
              <Link href={c.href} className="mt-4">
                <Button variant={c.count > 0 ? "primary" : "outline"} size="md" className="w-full">
                  {c.count > 0 ? "Open" : "Look anyway"}
                </Button>
              </Link>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
