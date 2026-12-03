import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { getSubmission } from "@/lib/db/submissions";
import { paperPathFromRow } from "@/lib/exam/paths";

/**
 * Reads one submission back.
 *
 * There are no student accounts, so the id is the only key — anyone holding
 * the link can read it. The page says so, rather than implying a privacy it
 * does not have.
 */
export const metadata: Metadata = {
  title: "Your submission — onsonCefer",
  // Not something to index: it is one person's writing behind an unguessable id.
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function SubmissionPage({
  params,
}: PageProps<"/account/submissions/[id]">) {
  const { id } = await params;
  const submission = await getSubmission(id);
  if (!submission) notFound();

  const { paper, responses } = submission;
  const speaking = paper.skill === "SPEAKING";
  const words = responses.reduce((sum, r) => sum + (r.words ?? 0), 0);

  return (
    <>
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-14">
        <Link
          href={paperPathFromRow(paper.exam, paper.skill, paper.slug)}
          className="text-[13.5px] font-medium text-muted hover:text-foreground"
        >
          ← {paper.title}
        </Link>

        <h1 className="mt-4 text-[32px] font-medium tracking-[-0.035em]">
          What you handed in
        </h1>
        <p className="mt-3 text-[14px] text-muted">
          {paper.title} ·{" "}
          {submission.createdAt.toLocaleString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
          {!speaking && <> · {words} words in total</>}
        </p>

        <div className="mt-6 rounded-site border border-line bg-tint p-5">
          <p className="text-[14px] font-semibold">Not marked.</p>
          <p className="mt-2 text-[13.5px] leading-6 text-muted">
            {speaking ? "Speaking" : "Writing"} is marked against the official
            criteria rather than by counting right answers, and onsonCefer
            cannot do that yet. Nothing on this page is a score or a band. Your
            work is kept so you can read it back and compare it with a later
            attempt.
          </p>
          <p className="mt-3 text-[13px] leading-6 text-muted">
            This page has no password — the address itself is the key. Anyone
            you send it to can read what is below.
          </p>
        </div>

        <div className="mt-10 space-y-10">
          {responses.map((response) => (
            <section key={response.partNumber}>
              <h2 className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
                <span className="text-[17px] font-semibold tracking-[-0.02em]">
                  {speaking ? "Part" : "Task"} {response.partNumber}
                </span>
                <span className="text-[13px] text-muted">
                  {speaking
                    ? response.audioId
                      ? response.audioSeconds
                        ? `${response.audioSeconds} seconds`
                        : "recorded"
                      : "nothing recorded"
                    : `${response.words ?? 0} words`}
                </span>
              </h2>

              {speaking ? (
                response.audioId ? (
                  <audio
                    controls
                    preload="none"
                    src={`/api/media/${response.audioId}`}
                    className="mt-4 h-10 w-full"
                  />
                ) : (
                  <p className="mt-4 text-[14px] text-muted italic">
                    You did not record anything for this part.
                  </p>
                )
              ) : response.text && response.text.trim() !== "" ? (
                // Preserves the paragraph breaks the candidate typed.
                <p className="mt-4 text-[15px] leading-8 whitespace-pre-wrap">
                  {response.text}
                </p>
              ) : (
                <p className="mt-4 text-[14px] text-muted italic">
                  You left this one blank.
                </p>
              )}
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
