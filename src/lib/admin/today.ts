import type { Skill } from "@/generated/prisma";
import { prisma } from "@/lib/db/client";
import { mockNameOf } from "@/lib/exam/mock-name";
import { getSettings } from "@/lib/booking/settings";
import { dayKey, timeOf } from "@/lib/i18n/dates";

/**
 * The owner's day, on one screen.
 *
 * Three questions, in the order they matter: who has paid and is waiting
 * on me, who is coming in today, and what is waiting to be marked. Then
 * the setup checklist, which answers the only question that matters
 * before any of those — is this thing actually open for business.
 *
 * Everything is counted here rather than in the page, so the page is a
 * layout and this is the part with a test around it.
 */

export type Waiting = {
  code: string;
  name: string;
  /** "Full mock", "Listening" — what they booked. */
  kind: string;
  when: string;
};

export type Seat = {
  /** "14:00", Tashkent. */
  time: string;
  name: string;
  test: string;
};

export type Job = { skill: string; count: number };

export type ChecklistItem = {
  id: "card" | "times" | "teachers" | "mock" | "sample" | "pictures";
  label: string;
  done: boolean;
  /** Where to go and fix it. Absent on the one the owner ticks by hand. */
  href?: string;
  /** What is missing, when that is worth saying. */
  note?: string;
};

export type Today = {
  toCheck: number;
  waiting: Waiting[];
  seats: Seat[];
  marking: Job[];
  checklist: ChecklistItem[];
};

const SKILLS: Skill[] = ["LISTENING", "READING", "WRITING", "SPEAKING"];

const NAME: Record<Skill, string> = {
  LISTENING: "Listening",
  READING: "Reading",
  WRITING: "Writing",
  SPEAKING: "Speaking",
};

function label(kind: string): string {
  return kind === "FULL" ? "Full mock" : NAME[kind as Skill] ?? kind;
}

export async function today(now = new Date()): Promise<Today> {
  const settings = await getSettings();
  const key = dayKey(now.toISOString());

  const [checking, centre, marking, teachers, papers] = await Promise.all([
    prisma.booking.findMany({
      where: { status: "CHECKING" },
      orderBy: { createdAt: "asc" },
      select: { code: true, fullName: true, kind: true, createdAt: true },
    }),
    // Today's seats. A day is a day in Tashkent, so the window is built
    // from the day key rather than from the server's own midnight.
    prisma.booking.findMany({
      where: {
        status: "CONFIRMED",
        place: "CENTRE",
        slotStart: { gte: new Date(`${key}T00:00:00.000+05:00`), lt: new Date(`${key}T23:59:59.999+05:00`) },
      },
      orderBy: { slotStart: "asc" },
      select: {
        fullName: true,
        kind: true,
        slotStart: true,
        paper: { select: { title: true, mockName: true } },
      },
    }),
    prisma.sittingSection.groupBy({
      by: ["skill"],
      where: { state: "MARKING" },
      _count: { _all: true },
    }),
    prisma.teacherRole.findMany({ select: { mark: true } }),
    prisma.paper.findMany({
      where: { published: true },
      select: { skill: true, inUse: true, freeSample: true },
    }),
  ]);

  const marked = new Set(teachers.flatMap((t) => t.mark));
  const missingTeachers = SKILLS.filter((s) => !marked.has(s));

  const inUse = new Set(papers.filter((p) => p.inUse && !p.freeSample).map((p) => p.skill));
  const missingSections = SKILLS.filter((s) => !inUse.has(s));
  const samples = new Set(papers.filter((p) => p.freeSample).map((p) => p.skill));

  const checklist: ChecklistItem[] = [
    {
      id: "card",
      label: "A card for students to pay into",
      done: settings.card !== "" && settings.cardHolder !== "",
      href: "/admin/settings",
      note: settings.card === "" ? "No card number: the payment step is blank." : undefined,
    },
    {
      id: "times",
      label: "Centre times",
      done: settings.week.some((day) => day.length > 0),
      href: "/admin/settings",
      note: settings.week.some((day) => day.length > 0) ? undefined : "Nobody can book a seat until a day has a time.",
    },
    {
      id: "teachers",
      label: "A teacher for every section",
      done: missingTeachers.length === 0,
      href: "/admin/teachers",
      note: missingTeachers.length > 0 ? `Nobody marks ${missingTeachers.map((s) => NAME[s]).join(", ")}.` : undefined,
    },
    {
      id: "mock",
      label: "A published mock, all four sections in use",
      done: missingSections.length === 0,
      href: "/admin/papers",
      note: missingSections.length > 0 ? `Missing ${missingSections.map((s) => NAME[s]).join(", ")}.` : undefined,
    },
    {
      id: "sample",
      label: "A published free sample",
      done: samples.size > 0,
      href: "/admin/papers",
      note: samples.size === 0 ? "/sample shows nothing until one is published." : undefined,
    },
    {
      id: "pictures",
      label: "The bot's two pictures, in BotFather",
      done: settings.botPicturesDone,
      // No link: Telegram will not say whether they are set, and will not
      // set them either. The owner does it by hand and ticks it here.
      note: settings.botPicturesDone ? undefined : "The userpic and the picture above Start.",
    },
  ];

  return {
    toCheck: checking.length,
    waiting: checking.slice(0, 6).map((b) => ({
      code: b.code,
      name: b.fullName,
      kind: label(b.kind),
      when: timeOf(b.createdAt.toISOString()),
    })),
    seats: centre.map((b) => ({
      time: b.slotStart ? timeOf(b.slotStart.toISOString()) : "—",
      name: b.fullName,
      test: `${label(b.kind)}${b.paper ? ` · ${mockNameOf(b.paper)}` : ""}`,
    })),
    marking: marking
      .map((m) => ({ skill: NAME[m.skill], count: m._count._all, order: SKILLS.indexOf(m.skill) }))
      .sort((a, b) => a.order - b.order)
      .map(({ skill, count }) => ({ skill, count })),
    checklist,
  };
}
