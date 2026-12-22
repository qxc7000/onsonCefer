import { notFound, redirect } from "next/navigation";
import { MarkingView } from "@/components/admin/MarkingView";
import type { Conversion, MarkPart, MarkingItem, QueueItem, RecentItem } from "@/components/admin/types";
import { currentStaff } from "@/lib/admin/auth";
import { markConversion, markParts, markedRecently, markingItem, markingQueue } from "@/lib/admin/sittings";
import { currentStudentId } from "@/lib/auth/web-session";
import { prisma } from "@/lib/db/client";
import { currentRole } from "@/lib/teach/roles";
import { logout } from "@/app/account-actions";
import { submitMarks } from "./actions";

export const dynamic = "force-dynamic";

/**
 * The marking screen. There is only one.
 *
 * It used to exist twice — here for Telegram teachers and at
 * `/admin/mark/<section>` for a password account with a
 * WRITING_TEACHER or SPEAKING_TEACHER role — two logins and two screens
 * for the same job. Teachers are Telegram users now, and the owner can
 * open this too, from the Teaching group in the admin sidebar.
 *
 * Listening and Reading are marked by the computer against the answer
 * key, so there is no queue to show for them and this is a 404.
 */
export default async function MarkSection({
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

  // Either door: a teacher with the section, or the owner.
  const staff = await currentStaff();
  const studentId = staff ? null : await currentStudentId();
  if (!staff && !studentId) redirect(`/login?next=${encodeURIComponent(`/teach/mark/${slug}`)}`);

  let markerId: string;
  let markerName: string;

  if (staff) {
    markerId = staff.id;
    markerName = staff.name;
  } else {
    const role = await currentRole();
    if (!role) redirect("/");
    if (!role.mark.includes(slug === "writing" ? "writing" : "speaking")) redirect("/teach");
    const me = await prisma.student.findUnique({
      where: { id: studentId! },
      select: { firstName: true, lastName: true, fullName: true },
    });
    markerId = studentId!;
    markerName = me?.fullName ?? ([me?.firstName, me?.lastName].filter(Boolean).join(" ") || "Teacher");
  }

  const [queue, recent] = await Promise.all([markingQueue(section), markedRecently(section, markerId)]);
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
      teacherName={markerName}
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
