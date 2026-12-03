import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { ImportForm } from "@/components/admin/ImportForm";
import { Card, PageHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Paste a paper — onsonCefer admin" };
export const dynamic = "force-dynamic";

const FORMAT = `TITLE / SLUG / SUMMARY / MINUTES    the paper's details, at the top
EXAM multilevel | ielts-academic    which exam's shape (default: multilevel)
SKILL reading | listening |         which section (default: reading)
      writing | speaking
=== PART 1                          starts each part
INSTRUCTION / TITLE / INTRO         the part's details
LAYOUT texts                        each paragraph in its own box
OPTIONS-TITLE / OPTIONS             the lettered list, "A some text"
                                    blank line, then the passage
I | text                            a paragraph with a printed label
QUESTIONS                           everything after this is questions
GROUP <instruction>                 starts a new instruction group

21 CHOICE <question>                multiple choice
- wrong option
* right option                      the star marks the answer

25 TF <statement>                   True / False / No Information
= FALSE                             TRUE | FALSE | NI

15 MATCH Paragraph I                pick from the lettered list
= E

30 GAP <sentence with {30}>         gap in a sentence
= 70900 / 70,900                    alternatives split by /

1 GAP                               gap written as {1} in the passage
= pigment

Listening, Writing and Speaking use the same grammar, plus one
directive each inside a part:

AUDIO a1b2c3d4.mp3                  a file id from Audio and images
SECONDS 412                         how long it runs, optional

WORDS 150                           what a writing task asks for
IMAGE e5f6a7b8.png                  a chart it refers to, optional

PREP 60                             speaking: thinking time
SPEAK 120                           speaking: how long they talk

A Writing or Speaking part has a TITLE and body text like any
other — the body is the task — and simply no QUESTIONS.`;

export default function ImportPage() {
  return (
    <AdminShell current="/admin/import">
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
          eyebrow="Content"
          title="Paste a paper"
        />

        <p className="mt-5 max-w-2xl text-[14px] leading-7 text-muted">
          Write the paper as plain text and paste it here — the whole thing at
          once, rather than filling in a form per question. Everything is
          checked before anything is saved, and it saves as a draft. All four
          sections go in this way; <code className="font-mono text-[13px]">SKILL</code>{" "}
          at the top says which.
        </p>

        <details className="mt-5">
          <summary className="cursor-pointer text-[13.5px] font-medium text-link">
            The format
          </summary>
          <Card tone="quiet" className="mt-3">
            <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-6 text-muted">
              {FORMAT}
            </pre>
          </Card>
        </details>

        <ImportForm />
      </main>
    </AdminShell>
  );
}
