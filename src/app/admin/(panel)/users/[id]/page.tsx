import { notFound } from "next/navigation";
import { UserDetail, type UserBooking, type UserDetailData, type UserResult } from "@/components/admin/UsersView";
import { overall, scoreOfSection } from "@/lib/admin/sittings";
import { prisma } from "@/lib/db/client";
import { money } from "@/lib/i18n/dict";
import { longWhen, shortWhen } from "@/lib/i18n/dates";
import { giveRetry } from "../actions";

export const dynamic = "force-dynamic";

const STATE = {
  AWAITING_PAYMENT: "awaiting",
  CHECKING: "checking",
  REJECTED: "rejected",
  CONFIRMED: "confirmed",
} as const;

export default async function OneUser({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const student = await prisma.student.findUnique({
    where: { id },
    include: {
      teacher: { select: { id: true } },
      bookings: {
        orderBy: { createdAt: "desc" },
        include: {
          paper: { select: { title: true } },
          sittings: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { sections: { select: { state: true } } },
          },
        },
      },
      sittings: {
        orderBy: { date: "desc" },
        include: { sections: { select: { skill: true, state: true, rawScore: true, score75: true } } },
      },
    },
  });
  if (!student) notFound();

  const bookings: UserBooking[] = student.bookings
    .filter((b) => b.status !== "EXPIRED" && b.status !== "CANCELLED")
    .map((b) => {
      const sitting = b.sittings[0];
      const status: UserBooking["status"] =
        b.status in STATE
          ? STATE[b.status as keyof typeof STATE]
          : !sitting
            ? "confirmed"
            : sitting.sections.every((s) => s.state === "DONE")
              ? "done"
              : sitting.sections.some((s) => s.state === "IN_PROGRESS")
                ? "in_progress"
                : "marking";
      return {
        id: b.id,
        code: b.code,
        test: b.paper?.title ?? "Full mock",
        where: b.place === "CENTRE"
          ? `Centre${b.slotStart ? ` · ${longWhen(b.slotStart.toISOString(), "en")}` : ""}`
          : "Online",
        price: `${money(b.price)} so'm${b.cash ? " · cash" : ""}`,
        date: shortWhen(b.createdAt.toISOString(), "en"),
        status,
        // Used once an attempt exists and is no longer running.
        used: Boolean(sitting && sitting.sections.every((s) => s.state !== "IN_PROGRESS")),
        note: b.extraTries > 0 ? `${b.extraTries} extra ${b.extraTries === 1 ? "try" : "tries"} given` : undefined,
      };
    });

  const results: UserResult[] = student.sittings
    .filter((s) => s.sections.length > 0 && s.sections.every((x) => x.state === "DONE"))
    .map((s) => {
      const sections = scoreOfSection(s.sections);
      const total = overall(sections);
      return {
        id: s.id,
        test: s.kind === "FULL" ? "Full mock" : "Single section",
        date: shortWhen(s.date.toISOString(), "en"),
        score: total ? `${total.average} / 75` : null,
        level: total?.level ?? null,
      };
    });

  const user: UserDetailData = {
    id: student.id,
    name: student.fullName ?? [student.firstName, student.lastName].filter(Boolean).join(" "),
    username: student.username,
    phone: student.phone,
    joined: shortWhen(student.createdAt.toISOString(), "en"),
    lang: student.lang === "EN" ? "en" : "uz",
    teacher: student.teacher !== null,
    bookings,
    results,
  };

  return <UserDetail user={user} giveRetry={giveRetry} />;
}
