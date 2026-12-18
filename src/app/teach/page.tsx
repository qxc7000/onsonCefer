import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { buttonClass } from "@/components/ui/button-styles";
import { currentStudentId } from "@/lib/auth/web-session";
import { prisma } from "@/lib/db/client";
import { SKILL_TO_DB } from "@/lib/db/map";
import { currentRole } from "@/lib/teach/roles";

export const metadata: Metadata = {
  title: "Teacher area — CeferMock",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const SECTION_NAME = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
} as const;

/**
 * A teacher's own queue.
 *
 * The role is checked here and again on every marking page: this is a
 * normal student session with a row saying what they may mark, so the
 * only thing standing between a student and somebody else's scripts is
 * that check being made every time.
 */
export default async function TeachPage() {
  const studentId = await currentStudentId();
  if (!studentId) redirect("/login?next=%2Fteach");

  const role = await currentRole();
  if (!role) redirect("/");

  const waiting = await prisma.paper.count({ where: { forReview: true } });

  const counts = await Promise.all(
    role.mark.map(async (skill) => ({
      skill,
      waiting: await prisma.sittingSection.count({
        where: { skill: SKILL_TO_DB[skill], state: "MARKING" },
      }),
    })),
  );

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10 sm:py-14">
        <h1 className="text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-zinc-950">Teacher area</h1>

        {counts.length === 0 ? (
          <p className="mt-4 text-[15px] text-zinc-600">
            You don&apos;t have a section to mark yet. The centre will tell you when you do.
          </p>
        ) : (
          <ul className="mt-8 space-y-3">
            {counts.map((c) => (
              <li
                key={c.skill}
                className="flex items-center gap-4 rounded-xl bg-white px-5 py-4 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium text-zinc-950">{SECTION_NAME[c.skill]}</p>
                  <p className="text-[13px] text-zinc-500">
                    {c.waiting === 0 ? "Nothing waiting" : `${c.waiting} waiting to be marked`}
                  </p>
                </div>
                <Link href={`/teach/${c.skill}`} className={buttonClass(c.waiting > 0 ? "primary" : "outline", "md")}>
                  Open
                </Link>
              </li>
            ))}
          </ul>
        )}

        {/* Any teacher may review: reading a paper is not marking it, so
            it is not tied to the section they mark. */}
        <div className="mt-8 flex items-center gap-4 rounded-xl bg-white px-5 py-4 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-medium text-zinc-950">Review tests</p>
            <p className="mt-1 text-[13px] text-zinc-500">
              {waiting === 0
                ? "Nothing waiting"
                : `${waiting} ${waiting === 1 ? "test" : "tests"} to read through`}
            </p>
          </div>
          <Link href="/teach/review" className={buttonClass(waiting > 0 ? "primary" : "outline", "md")}>
            Open
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
