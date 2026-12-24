import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ResultPage } from "@/components/online/ResultPage";
import { currentStudentId } from "@/lib/auth/web-session";
import { resultFor } from "@/lib/student/result";
import { getLang, getT } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: "Your result — CeferMock",
  description: "Your CeferMock result.",
  // Somebody's own scores. Never in a search result.
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * One result, for the student who sat it and nobody else.
 *
 * A sitting that belongs to someone else is a 404, not a 403: the owner of
 * a result should not be able to learn that another id exists by being
 * told they are not allowed to see it. The owner reads results through
 * Sittings in the panel, not here.
 */
export default async function Result({ params }: PageProps<"/results/[id]">) {
  const { id } = await params;

  const studentId = await currentStudentId();
  if (!studentId) redirect(`/login?next=${encodeURIComponent(`/results/${id}`)}`);

  const lang = await getLang();
  const result = await resultFor(id, studentId, lang);
  if (!result) notFound();

  const t = await getT();
  return <ResultPage result={result} t={t} />;
}
