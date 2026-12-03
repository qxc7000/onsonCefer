import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, PageHeader, primary, secondary } from "@/components/admin/ui";
import { getDashboard } from "@/lib/db/admin";

export const metadata: Metadata = { title: "Dashboard — onsonCefer admin" };
export const dynamic = "force-dynamic";

function Stat({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: number;
  note?: string;
  tone?: "warn" | "bad";
}) {
  const colour =
    tone === "bad"
      ? "text-red-700"
      : tone === "warn"
        ? "text-muted"
        : "text-foreground";
  return (
    <Card>
      <div className="p-5">
        <p className="text-[12px] font-semibold tracking-[0.04em] text-muted uppercase">
          {label}
        </p>
        <p className={`mt-1.5 text-[30px] font-medium tabular-nums ${colour}`}>
          {value}
        </p>
        {note && <p className="mt-0.5 text-[12.5px] text-muted">{note}</p>}
      </div>
    </Card>
  );
}

export default async function DashboardPage() {
  const d = await getDashboard();

  // Every exam × section with nothing in it — the honest list of what is left.
  const missing = d.coverage.filter((c) => c.published === 0 && c.drafts === 0);

  return (
    <AdminShell current="/admin">
      <main className="mx-auto w-full max-w-3xl px-6 py-10">
        <PageHeader
          eyebrow="Overview"
          title="Dashboard"
          actions={
            <>
              <Link href="/admin/import" className={primary}>
                Paste a paper
              </Link>
              <Link href="/admin/papers" className={secondary}>
                All papers
              </Link>
            </>
          }
        />

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Papers" value={d.papers} note={`${d.drafts} draft`} />
          <Stat label="Live" value={d.published} note="visible to students" />
          <Stat label="Questions" value={d.questions} note="across all papers" />
          <Stat
            label="Blocked"
            value={d.withErrors}
            note={d.withErrors === 0 ? "nothing to fix" : "errors stop publishing"}
            tone={d.withErrors > 0 ? "bad" : undefined}
          />
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Stat
            label="Handed in"
            value={d.submissions}
            note="writing and speaking · none marked"
          />
          <Stat
            label="Files"
            value={d.media.files}
            note={
              d.media.unused === 0
                ? "all in use"
                : `${d.media.unused} used by no paper`
            }
          />
        </div>

        {d.withWarnings > 0 && (
          <p className="mt-3 text-[13px] text-muted">
            {d.withWarnings} paper{d.withWarnings === 1 ? "" : "s"} publishable
            but carrying warnings.
          </p>
        )}

        {/* ------------------------------------------------- coverage ------ */}
        <section className="mt-12">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em]">
            Coverage
          </h2>
          <p className="mt-2 max-w-2xl text-[13px] leading-6 text-muted">
            Every exam and section. A section with nothing in it reads &ldquo;Not
            ready&rdquo; to students until its first paper is published.
          </p>

          <Card className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="px-5 py-2.5 font-semibold">Exam</th>
                  <th className="px-5 py-2.5 font-semibold">Section</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Live</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Drafts</th>
                  <th className="px-5 py-2.5 text-right font-semibold">
                    Questions
                  </th>
                </tr>
              </thead>
              <tbody>
                {d.coverage.map((c) => (
                  <tr
                    key={`${c.exam}-${c.skill}`}
                    className="border-b border-line last:border-b-0"
                  >
                    <td className="px-5 py-2.5 text-muted">{c.examName}</td>
                    <td className="px-5 py-2.5 font-medium">{c.skillName}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums">
                      {c.published > 0 ? (
                        c.published
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td className="px-5 py-2.5 text-right tabular-nums text-muted">
                      {c.drafts > 0 ? c.drafts : "—"}
                    </td>
                    <td className="px-5 py-2.5 text-right tabular-nums text-muted">
                      {c.questions > 0 ? c.questions : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {missing.length > 0 && (
            <p className="mt-3 text-[13px] leading-6 text-muted">
              {missing.length} of {d.coverage.length} sections still empty:{" "}
              {missing.map((m) => `${m.examName} ${m.skillName}`).join(", ")}.
            </p>
          )}
        </section>

        {/* -------------------------------------------------- recent ------- */}
        {d.recent.length > 0 && (
          <section className="mt-12">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em]">
              Recently edited
            </h2>
            <ul className="mt-4 space-y-2">
              {d.recent.map((paper) => (
                <li key={paper.id}>
                  <Link
                    href={`/admin/papers/${paper.id}`}
                    className="flex items-center justify-between gap-4 rounded-site border border-line bg-panel px-5 py-3 transition-colors hover:border-foreground/25 hover:bg-tint"
                  >
                    <span className="min-w-0 truncate text-[14.5px] font-medium">
                      {paper.title || "Untitled paper"}
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-[12px]">
                      <span className="text-muted">
                        {paper.exam === "IELTS_ACADEMIC"
                          ? "IELTS Academic"
                          : "Multilevel"}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          paper.published
                            ? "bg-green-50 text-green-800"
                            : "bg-tint text-muted"
                        }`}
                      >
                        {paper.published ? "Live" : "Draft"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </AdminShell>
  );
}
