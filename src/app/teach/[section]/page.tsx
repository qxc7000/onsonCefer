import { notFound, redirect } from "next/navigation";
import { MarkingView } from "@/components/admin/MarkingView";
import type { Conversion, MarkPart, MarkingItem, QueueItem, RecentItem } from "@/components/admin/types";
import { markConversion, markParts, markedRecently, markingItem, markingQueue } from "@/lib/admin/sittings";
import { currentStudentId } from "@/lib/auth/web-session";
import { prisma } from "@/lib/db/client";
import { currentRole, mayMark } from "@/lib/teach/roles";
import { logout } from "@/app/account-actions";
import { submitMarks } from "./actions";

export const dynamic = "force-dynamic";

/**
 * A Telegram teacher's marking screen.
 *
 * The same queue, the same view and the same marking code as the staff
 * one at /admin/mark; what differs is the session. A teacher here signs
 * in the way students do, so the role is checked on this page and again
 * inside the action — a page check alone would leave the action open.
 */
export default async function TeachSection({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ item?: string }>;
}) {
  const { section: slug } = await params;
  const { item } = await searchParams;
  const section = slug === "writing" ? "W" : slug === "speaking" ? "S" : null;
  if (!section) notFound();

  const studentId = await currentStudentId();
  if (!studentId) redirect(`/login?next=${encodeURIComponent(`/teach/${slug}`)}`);
  const role = await currentRole();
  if (!role) redirect("/");
  if (!(await mayMark(slug === "writing" ? "writing" : "speaking"))) redirect("/teach");

  const me = await prisma.student.findUnique({
    where: { id: studentId },
    select: { firstName: true, lastName: true, fullName: true },
  });

  const [queue, recent] = await Promise.all([
    markingQueue(section),
    markedRecently(section, studentId),
  ]);
  const currentId = item ?? queue[0]?.id;
  // Nothing below carries the candidate's name: markingItem never asks the
  // database for one, so there is none to leak.
  const current: MarkingItem | null = currentId ? await markingItem(section, currentId) : null;

  const parts: MarkPart[] = markParts(section);
  const conversion: Conversion = markConversion(section);
  const note = section === "W" && !conversion ? "The official Writing conversion to 75 isn't set yet." : undefined;

  return (
    <MarkingView
      section={section}
      teacherName={me?.fullName ?? ([me?.firstName, me?.lastName].filter(Boolean).join(" ") || "Teacher")}
      queue={queue satisfies QueueItem[]}
      recent={recent satisfies RecentItem[]}
      current={current}
      parts={parts}
      conversion={conversion}
      note={note}
      onSubmit={submitMarks}
      logoutAction={logout}
    />
  );
}
