import { TeachersView, type Candidate, type TeacherRow } from "@/components/admin/TelegramTeachersView";
import { prisma } from "@/lib/db/client";
import { SKILL_FROM_DB } from "@/lib/db/map";
import { shortWhen } from "@/lib/i18n/dates";
import { removeTeacher, saveTeacher } from "./actions";

export const dynamic = "force-dynamic";

/**
 * Teachers are Telegram users the owner picks.
 *
 * The older password accounts still sign in and still mark — they are
 * managed at /admin/teachers/staff — but new teachers are made here, by
 * choosing somebody who has already logged in.
 */
export default async function TeachersPage({
  searchParams,
}: {
  searchParams: Promise<{ add?: string }>;
}) {
  const { add } = await searchParams;

  const [roles, people] = await Promise.all([
    prisma.teacherRole.findMany({
      include: { student: { select: { id: true, firstName: true, lastName: true, fullName: true, username: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.student.findMany({
      where: { teacher: null },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: { id: true, firstName: true, lastName: true, fullName: true, username: true, phone: true },
    }),
  ]);

  const nameOf = (s: { firstName: string; lastName: string | null; fullName: string | null }) =>
    s.fullName ?? [s.firstName, s.lastName].filter(Boolean).join(" ");

  const teachers: TeacherRow[] = roles.map((r) => ({
    id: r.studentId,
    name: nameOf(r.student),
    username: r.student.username,
    since: shortWhen(r.createdAt.toISOString(), "en"),
    review: r.review,
    mark: r.mark.map((s) => SKILL_FROM_DB[s]),
  }));

  const candidates: Candidate[] = people.map((s) => ({
    id: s.id,
    name: nameOf(s),
    username: s.username,
    phone: s.phone,
  }));

  return (
    <TeachersView
      teachers={teachers}
      candidates={candidates}
      initialPick={add}
      actions={{ save: saveTeacher, remove: removeTeacher }}
    />
  );
}
