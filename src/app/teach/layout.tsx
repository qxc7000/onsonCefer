// A teacher's area. Same shell as the owner's panel: one look for work.
import { redirect } from "next/navigation";
import { AdminShell, type NavGroup } from "@/components/admin/AdminShell";
import { currentStaff } from "@/lib/admin/auth";
import { currentStudentId } from "@/lib/auth/web-session";
import { prisma } from "@/lib/db/client";
import { currentRole } from "@/lib/teach/roles";
import { workFor } from "@/lib/teach/work";
import { logout } from "../account-actions";

/**
 * Who may be here, and what they see.
 *
 * Two kinds of visitor: a teacher, signed in the way students are and
 * holding a `TeacherRole`, and the owner, who can open these screens
 * from the Teaching group in the panel. Everyone else is sent away.
 *
 * The check is made here **and** on every page below, because a layout
 * is not a gate: Next renders a page's own data fetching alongside its
 * layout, so a page that trusted this would be reading a queue before
 * anybody had said the visitor could see it.
 */
export default async function TeachLayout({ children }: { children: React.ReactNode }) {
  const staff = await currentStaff();

  if (staff) {
    const work = await workFor(null, true);
    return (
      <AdminShell userName={staff.name} roleLabel="Owner" groups={[teaching(work)]} logoutAction={logout}>
        {children}
      </AdminShell>
    );
  }

  const studentId = await currentStudentId();
  if (!studentId) redirect("/login?next=%2Fteach");
  const role = await currentRole();
  if (!role) redirect("/");

  const [me, work] = await Promise.all([
    prisma.student.findUnique({
      where: { id: studentId },
      select: { firstName: true, lastName: true, fullName: true },
    }),
    workFor(role),
  ]);

  const name = me?.fullName ?? ([me?.firstName, me?.lastName].filter(Boolean).join(" ") || "Teacher");
  const label =
    work.mark.length === 1 ? `${work.mark[0].label} teacher` : work.mark.length > 1 ? "Teacher" : "Reviewer";

  return (
    <AdminShell userName={name} roleLabel={label} groups={[teaching(work)]} logoutAction={logout}>
      {children}
    </AdminShell>
  );
}

function teaching(work: Awaited<ReturnType<typeof workFor>>): NavGroup {
  return {
    title: "Your work",
    items: [
      { href: "/teach", label: "Your work", icon: "today" },
      { href: "/teach/review", label: "Review tests", icon: "review", count: work.review, countTitle: "Papers out for review" },
      ...work.mark.map((m) => ({
        href: `/teach/mark/${m.skill}`,
        label: `Mark ${m.label}`,
        icon: "mark" as const,
        count: m.count,
        countTitle: `${m.label} waiting to be marked`,
      })),
    ],
  };
}
