// The owner's area: the panel, plus the teaching screens they can open too.
import { redirect } from "next/navigation";
import { AdminShell, type NavGroup } from "@/components/admin/AdminShell";
import { currentStaff } from "@/lib/admin/auth";
import { awaitingWritingUpload } from "@/lib/admin/sittings";
import { workFor } from "@/lib/teach/work";
import { prisma } from "@/lib/db/client";
import { logout } from "../_actions";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const staff = await currentStaff();
  if (!staff) redirect("/admin/login?next=/admin");

  const [photos, toCheck, work] = await Promise.all([
    awaitingWritingUpload(),
    prisma.booking.count({ where: { status: "CHECKING" } }),
    // `everything`: the owner can open any queue, whatever TeacherRole says.
    workFor(null, true),
  ]);

  const groups: NavGroup[] = [
    {
      // Money first. Bookings is at the top because it is the only page
      // with somebody waiting on the other end of it: a student who has
      // paid and is watching their phone. Everything else can wait a day.
      title: "Workspace",
      items: [
        { href: "/admin", label: "Today", icon: "today" },
        { href: "/admin/bookings", label: "Bookings", icon: "bookings", count: toCheck, countTitle: "Payments waiting to be checked" },
        { href: "/admin/users", label: "Users", icon: "users" },
        { href: "/admin/teachers", label: "Teachers", icon: "teachers" },
        { href: "/admin/settings", label: "Settings", icon: "settings" },
        { href: "/admin/sittings", label: "Sittings", icon: "sittings", count: photos, countTitle: "Sittings waiting for Writing photos" },
        { href: "/admin/papers", label: "Papers", icon: "papers" },
      ],
    },
    {
      // The same screens the teachers use, not copies of them.
      title: "Teaching",
      items: [
        { href: "/teach/review", label: "Review tests", icon: "review", count: work.review, countTitle: "Papers out for review" },
        ...work.mark.map((m) => ({
          href: `/teach/mark/${m.skill}`,
          label: `Mark ${m.label}`,
          icon: "mark" as const,
          count: m.count,
          countTitle: `${m.label} waiting to be marked`,
        })),
      ],
    },
  ];

  return (
    <AdminShell userName={staff.name} roleLabel="Owner" groups={groups} logoutAction={logout}>
      {children}
    </AdminShell>
  );
}
