import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  Card,
  CardActions,
  Field,
  PageHeader,
  Section,
  danger,
  input,
  mono,
  primary,
} from "@/components/admin/ui";
import { deletePaper, setPublished, updatePaper } from "@/lib/admin/actions";
import { getPaperForEdit } from "@/lib/db/admin";
import { paperPathFromRow } from "@/lib/exam/paths";
import { questionsOfPart } from "@/lib/exam/types";

export const metadata: Metadata = { title: "Edit paper — onsonCefer admin" };
export const dynamic = "force-dynamic";

export default async function EditPaperPage({
  params,
  searchParams,
}: PageProps<"/admin/papers/[id]">) {
  const { id } = await params;
  const query = await searchParams;
  const found = await getPaperForEdit(id);
  if (!found) notFound();

  const { row, problems } = found;
  const errors = problems.filter((p) => p.level === "error");
  const warnings = problems.filter((p) => p.level === "warning");

  // A paper nobody has typed into yet. Listing every missing field as an error
  // the moment it is created is true but useless — it reads as nine failures
  // when the real state is simply "not started".
  const started = (part: (typeof row.parts)[number]) =>
    part.title.trim() !== "" ||
    part.instruction.trim() !== "" ||
    part.paragraphs.length > 0;
  const filled = row.parts.filter(started).length;
  // Reading has the on-page builder; the rest still use the part forms.
  const reading = found.domain.skill === "reading";
  const untouched = filled === 0;
  const total = found.domain.parts.reduce(
    (n, part) => n + questionsOfPart(part).length,
    0,
  );

  return (
    <AdminShell current="/admin/papers">
      <main className="mx-auto w-full max-w-3xl px-6 py-10">
        <PageHeader
          back={
            <Link
              href="/admin/papers"
              className="text-[13px] font-medium text-muted hover:text-foreground"
            >
              ← All papers
            </Link>
          }
          eyebrow={row.published ? "Live" : "Draft"}
          title={row.title || "Untitled paper"}
          actions={
            <>
              <form action={setPublished}>
                <input type="hidden" name="id" value={row.id} />
                <input
                  type="hidden"
                  name="publish"
                  value={String(!row.published)}
                />
                <button
                  type="submit"
                  disabled={!row.published && errors.length > 0}
                  title={
                    !row.published && errors.length > 0
                      ? "Fix the errors first"
                      : undefined
                  }
                  className="a-btn a-btn--primary disabled:cursor-not-allowed disabled:opacity-35"
                >
                  {row.published ? "Unpublish" : "Publish"}
                </button>
              </form>
              {reading && (
                <Link
                  href={`/admin/papers/${row.id}/build`}
                  className="a-btn a-btn--soft"
                >
                  Build
                </Link>
              )}
              <Link
                href={`/admin/papers/${row.id}/preview`}
                className="a-btn a-btn--ghost"
              >
                Preview
              </Link>
              <Link
                href={`/admin/papers/${row.id}/text`}
                className="a-btn a-btn--ghost"
              >
                As text
              </Link>
              {row.published && (
                <Link
                  href={paperPathFromRow(row.exam, row.skill, row.slug)}
                  className="a-btn a-btn--ghost"
                >
                  Open
                </Link>
              )}
            </>
          }
        />

        {query.blocked === "1" && (
          <div className="mt-6 rounded-site border border-red-200 bg-red-50 p-4 text-[13.5px] text-red-800">
            Publishing was refused — the checks at the bottom have to pass first.
          </div>
        )}

        {/* --------------------------------------------------------- parts -- */}
        <Section title="Parts" count={`${filled} of ${row.parts.length} started`}>
          <ul className="space-y-2.5">
            {row.parts.map((part, index) => {
              const questions = questionsOfPart(found.domain.parts[index]);
              const numbers = questions.map((q) => q.number);
              const range =
                numbers.length === 0
                  ? "no questions"
                  : `Q${Math.min(...numbers)}–${Math.max(...numbers)}`;
              const blank = part.title.trim() === "";

              return (
                <li key={part.id}>
                  <Link
                    href={
                      reading
                        ? `/admin/papers/${row.id}/build`
                        : `/admin/papers/${row.id}/parts/${part.id}`
                    }
                    className="a-card flex items-center gap-4 !p-4 transition-colors hover:bg-[var(--tint)]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--well)] text-[14px] font-semibold">
                      {part.number}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15.5px] font-semibold">
                        {blank ? (
                          <span className="font-normal text-muted italic">
                            No passage title yet
                          </span>
                        ) : (
                          part.title
                        )}
                      </span>
                      <span className="mt-0.5 block text-[12.5px] text-muted">
                        {range} · {part.paragraphs.length} paragraphs
                        {part.options.length > 0 &&
                          ` · ${part.options.length} options`}
                      </span>
                    </span>
                    <span className="shrink-0 text-[13px] font-medium text-link">
                      {blank ? "Start" : "Edit"} →
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Section>

        {/* ------------------------------------------------------ settings -- */}
        <Section title="Settings">
          <Card>
            <form action={updatePaper}>
              <input type="hidden" name="id" value={row.id} />
              <div className="grid gap-4 p-5 sm:grid-cols-2">
                <Field label="Title">
                  <input name="title" defaultValue={row.title} className={input} />
                </Field>
                <Field label="Web address" hint="Lowercase letters and hyphens">
                  <input name="slug" defaultValue={row.slug} className={mono} />
                </Field>
                <Field
                  label="Summary"
                  className="sm:col-span-2"
                  hint="Shown under the title in the list of papers"
                >
                  <input name="summary" defaultValue={row.summary} className={input} />
                </Field>
                <Field label="Minutes">
                  <input
                    name="minutes"
                    type="number"
                    min={1}
                    defaultValue={Math.round(row.seconds / 60)}
                    className={input}
                  />
                </Field>
              </div>
              <CardActions>
                <span className="text-[12.5px] text-muted">
                  {row.published ? "Live on the site" : "Not published"}
                </span>
                <button type="submit" className={primary}>
                  Save settings
                </button>
              </CardActions>
            </form>
          </Card>

          {/* Its own form — a form cannot be nested inside another. */}
          <form action={deletePaper} className="mt-3">
            <input type="hidden" name="id" value={row.id} />
            <button type="submit" className={danger}>
              Delete this paper and everything in it
            </button>
          </form>
        </Section>

        {/* ------------------------------------------------------- checks -- */}
        {untouched ? (
          <Section title="Checks" count="not started">
            <Card tone="quiet">
              <p className="p-5 text-[13.5px] leading-6 text-muted">
                Nothing is filled in yet, so there is nothing to check. Fill in
                the parts above and this will list exactly what is still
                missing before it can go live.
              </p>
            </Card>
          </Section>
        ) : (
          <Section
            title="Checks"
            count={
              errors.length > 0
                ? `${errors.length} to fix`
                : warnings.length > 0
                  ? `${warnings.length} warnings`
                  : "all clear"
            }
          >
            <Card tone="quiet">
              {errors.length === 0 && warnings.length === 0 ? (
                <p className="p-5 text-[13.5px] leading-6 text-muted">
                  Every check passes — {row.parts.length} parts
                  {total > 0 && `, ${total} questions numbered straight through`}
                  . This can be published.
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {[...errors, ...warnings].map((problem, index) => (
                    <li
                      key={index}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-[13.5px]"
                    >
                      <span
                        className={`a-badge shrink-0 ${
                          problem.level === "error" ? "a-badge--bad" : "a-badge--warn"
                        }`}
                      >
                        {problem.where}
                      </span>
                      <span className="text-muted">{problem.message}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </Section>
        )}
      </main>
    </AdminShell>
  );
}
