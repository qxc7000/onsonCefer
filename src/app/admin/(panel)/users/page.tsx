import { UsersView, type UserRow } from "@/components/admin/UsersView";
import { prisma } from "@/lib/db/client";
import { shortWhen } from "@/lib/i18n/dates";

export const dynamic = "force-dynamic";

/** Everybody who has ever logged in, newest first. */
export default async function UsersPage() {
  const rows = await prisma.student.findMany({
    orderBy: { createdAt: "desc" },
    take: 500,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      fullName: true,
      username: true,
      phone: true,
      lang: true,
      createdAt: true,
      teacher: { select: { id: true } },
      _count: { select: { bookings: true } },
      sittings: {
        where: { sections: { every: { state: "DONE" } } },
        orderBy: { date: "desc" },
        take: 1,
        select: { date: true, sections: { select: { score75: true } } },
      },
    },
  });

  const view: UserRow[] = rows.map((s) => {
    const last = s.sittings[0];
    const scored = last?.sections.map((x) => x.score75).filter((v): v is number => v !== null) ?? [];
    const average = scored.length
      ? Math.round((scored.reduce((a, b) => a + b, 0) / scored.length) * 10) / 10
      : null;
    return {
      id: s.id,
      name: s.fullName ?? [s.firstName, s.lastName].filter(Boolean).join(" "),
      username: s.username,
      phone: s.phone,
      joined: shortWhen(s.createdAt.toISOString(), "en"),
      lang: s.lang === "EN" ? "en" : "uz",
      bookings: s._count.bookings,
      lastResult: average !== null ? `${average} / 75` : null,
      teacher: s.teacher !== null,
    };
  });

  return <UsersView rows={view} />;
}
