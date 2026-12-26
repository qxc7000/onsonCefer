import type { MyTestRow } from "@/components/online/MyTests";
import type { TestStatus } from "@/components/online/TestList";
import type { OnlineSection } from "@/components/online/OnlineRunner";
import { nextStep, statusKeyOf, type BookingFacts } from "@/lib/booking/next-step";
import { limitSeconds, uploadWindowSeconds, type SectionProgress } from "@/lib/centre/progress";
import { prisma } from "@/lib/db/client";
import { mockNameOf } from "@/lib/exam/mock-name";
import { SKILL_FROM_DB } from "@/lib/db/map";
import { getPaper } from "@/lib/db/papers";
import type { SkillId } from "@/lib/exam/spec";
import type { Kind } from "./rules";
import { shortWhen } from "@/lib/i18n/dates";
import { getLang } from "@/lib/i18n/server";
import type { TestKind } from "@/lib/i18n/dict";
import { catalog } from "./catalog";
import { getSettings } from "./settings";

/**
 * A student's own bookings, as the profile list wants them.
 *
 * The state shown is the booking's, carried forward into the attempt once
 * there is one: a confirmed booking that has been sat is "being marked",
 * not "booked". Each row carries the one place its button should go, so
 * the screen never has to work that out.
 */

/**
 * The status word, from the one shared rule.
 *
 * This used to be its own switch here, and the bot had a third version
 * that never moved past "Booked". `nextStep` answers for all of them.
 */
function stateOf(booking: BookingFacts): TestStatus {
  return statusKeyOf(nextStep(booking)) as TestStatus;
}

export async function myBookings(studentId: string): Promise<MyTestRow[]> {
  const lang = await getLang();
  const settings = await getSettings();
  const items = await catalog(settings);

  const rows = await prisma.booking.findMany({
    where: { studentId, status: { notIn: ["EXPIRED", "CANCELLED"] } },
    orderBy: { createdAt: "desc" },
    include: {
      paper: { select: { id: true, title: true, mockName: true } },
      sittings: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true, sections: { select: { state: true } } },
      },
      _count: { select: { sittings: true } },
    },
  });

  return rows.map((b) => {
    const testId = b.paperId ?? "full";
    const item = items.find((i) => i.id === testId);
    const status = stateOf({
      code: b.code,
      status: b.status,
      place: b.place,
      slotStart: b.slotStart,
      reason: b.reason,
      extraTries: b.extraTries,
      sittings: b.sittings,
      used: b._count.sittings,
    });
    return {
      id: b.id,
      kind: b.kind.toLowerCase() as TestKind,
      // The mock's name, with the section shown beside it as a label.
      // The paper's own title keeps the section in it and is the admin's.
      title: (b.paper ? mockNameOf(b.paper) : item?.title) ?? "—",
      size: item?.size ?? [],
      minutes: item?.minutes ?? 0,
      price: b.price,
      status,
      // R9: the seat time for a centre booking. It used to print the day
      // the booking was made, which reads as the exam date and is not.
      when: shortWhen((b.slotStart ?? b.createdAt).toISOString(), lang),
      // One next step per row. Payment goes back into the booking flow on
      // the booking it belongs to; everything else goes to the test.
      href:
        status === "awaiting" || status === "rejected"
          ? `/book?code=${b.code}`
          : `/tests/${testId}`,
      // The result lives at its own page now. Falls back to the test page
      // when no sitting exists yet, so the link is never dead.
      resultHref: b.sittings[0] ? `/results/${b.sittings[0].id}` : `/tests/${testId}`,
    };
  });
}

/**
 * Where this student stands on one test.
 *
 * The page built from this decides whether the questions are sent at all,
 * so it is the one place that answers "is this test open to them". The
 * blur on a locked test is a picture; this is the lock.
 */
export type TestState =
  | { kind: "guest" }
  | { kind: "none" }
  | { kind: "awaiting"; code: string }
  | { kind: "checking"; code: string }
  | { kind: "rejected"; code: string; reason: string }
  | { kind: "booked_online" }
  | { kind: "booked_centre"; when: string; address: string }
  | { kind: "in_progress" }
  | { kind: "marking" }
  | { kind: "done"; resultHref: string };

export async function stateOfTest(
  studentId: string | null,
  testId: string,
): Promise<TestState> {
  if (!studentId) return { kind: "guest" };

  const settings = await getSettings();
  const item = (await catalog(settings)).find((i) => i.id === testId);
  if (!item) return { kind: "none" };

  const booking = await prisma.booking.findFirst({
    where: {
      studentId,
      kind: item.kind,
      paperId: item.kind === "FULL" ? null : item.id,
      status: { notIn: ["EXPIRED", "CANCELLED"] },
    },
    orderBy: { createdAt: "desc" },
    include: {
      sittings: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true, sections: { select: { state: true } } },
      },
      _count: { select: { sittings: true } },
    },
  });
  if (!booking) return { kind: "none" };

  switch (booking.status) {
    case "AWAITING_PAYMENT":
      return { kind: "awaiting", code: booking.code };
    case "CHECKING":
      return { kind: "checking", code: booking.code };
    case "REJECTED":
      return { kind: "rejected", code: booking.code, reason: booking.reason ?? "" };
  }

  // The one shared rule decides; this page only turns it into a link.
  const step = nextStep({
    code: booking.code,
    status: booking.status,
    place: booking.place,
    slotStart: booking.slotStart,
    reason: booking.reason,
    extraTries: booking.extraTries,
    sittings: booking.sittings,
    used: booking._count.sittings,
  });

  switch (step.step) {
    case "continue":
      return { kind: "in_progress" };
    case "marking":
      return { kind: "marking" };
    case "result":
      // Straight to the result itself, not the account page it is listed on.
      return { kind: "done", resultHref: `/results/${step.sittingId}` };
    case "come":
      return { kind: "booked_centre", when: step.at.toISOString(), address: settings.address };
    default:
      return { kind: "booked_online" };
  }
}

/** Every test's state for this student, for the list page. */
export async function statusByTest(studentId: string | null): Promise<Map<string, TestStatus>> {
  const out = new Map<string, TestStatus>();
  if (!studentId) return out;

  const settings = await getSettings();
  for (const item of await catalog(settings)) {
    const state = await stateOfTest(studentId, item.id);
    const status: TestStatus =
      state.kind === "guest" || state.kind === "none"
        ? "none"
        : state.kind === "booked_online" || state.kind === "booked_centre"
          ? "booked"
          : (state.kind as TestStatus);
    out.set(item.id, status);
  }
  return out;
}


/**
 * The sections of an attempt still to be sat, in exam order.
 *
 * Lives here rather than in the page because it reads the clock, and a
 * component's render is not allowed to. The clock is always
 * `limit − (now − startedAt)`, worked out on the server: a reload costs
 * the time it really took and no more.
 */
export async function onlineSections(
  studentId: string,
  item: { kind: Kind; id: string },
): Promise<{ sittingId: string; candidate: string; sections: OnlineSection[] } | null> {
  const order: SkillId[] = ["listening", "reading", "writing", "speaking"];

  const sitting = await prisma.sitting.findFirst({
    where: {
      studentId,
      booking: { kind: item.kind, paperId: item.kind === "FULL" ? null : item.id, place: "ONLINE" },
      sections: { some: { state: { in: ["IN_PROGRESS", "AWAITING_UPLOAD"] } } },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      student: { select: { firstName: true, fullName: true } },
      sections: { select: { skill: true, state: true, paperId: true, startedAt: true, progress: true } },
    },
  });
  if (!sitting) return null;

  const now = Date.now();
  const sections: OnlineSection[] = [];
  for (const skill of order) {
    const row = sitting.sections.find((s) => SKILL_FROM_DB[s.skill] === skill);
    if (!row || row.state === "DONE" || row.state === "MARKING" || !row.paperId) continue;

    const paperRow = await prisma.paper.findUnique({ where: { id: row.paperId }, select: { slug: true } });
    const paper = paperRow ? await getPaper("multilevel", skill, paperRow.slug) : null;
    if (!paper) continue;

    const total = limitSeconds(skill);
    const gone = row.startedAt ? Math.floor((now - row.startedAt.getTime()) / 1000) : 0;
    // Writing waiting for its photos is past its own clock but still
    // inside the photo window, and that window is what is left to show.
    // Reporting 0 here made a reload say "Late" on a page the server would
    // have accepted as on time for another twenty minutes.
    const budget = row.state === "AWAITING_UPLOAD" ? total + uploadWindowSeconds() : total;
    const left = Math.max(0, budget - gone);
    sections.push({
      skill,
      paper,
      secondsLeft: left,
      totalSeconds: total,
      expired: left === 0 && row.startedAt !== null,
      progress: (row.progress as SectionProgress | null) ?? {},
      state: row.state as OnlineSection["state"],
    });
  }

  return {
    sittingId: sitting.id,
    candidate: sitting.student.fullName ?? sitting.student.firstName,
    sections,
  };
}
