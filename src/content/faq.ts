import { listReadingPapers } from "@/lib/db/papers";
import { ALL_EXAMS } from "@/lib/exam/spec";
import { questionsOfPaper } from "@/lib/exam/types";

export type FaqItem = { q: string; a: string };

/**
 * Answers are written to be true of the platform as it stands. The counts come
 * from the database, so they cannot drift out of date as papers are published.
 */
export async function faqItems(): Promise<FaqItem[]> {
  // Counted per exam so this answer cannot drift out of date as papers land.
  const counts = await Promise.all(
    ALL_EXAMS.map(async (exam) => {
      const papers = await listReadingPapers(exam.id);
      const questions = papers.reduce(
        (total, paper) => total + questionsOfPaper(paper).length,
        0,
      );
      return { name: exam.name, papers: papers.length, questions };
    }),
  );

  const ready = counts.filter((c) => c.papers > 0);
  const readyText =
    ready.length === 0
      ? "Nothing is published yet — papers are being written."
      : ready
          .map(
            (c) =>
              `${c.name}: ${c.papers} complete Reading ${c.papers === 1 ? "paper" : "papers"} (${c.questions} questions), ready to sit at the centre.`,
          )
          .join(" ");

  return [
    {
      q: "Is this the official exam?",
      a: "No. This is independent practice material in the same format. Scores here are not official results and no certificate comes from them.",
    },
    {
      q: "Which exams does it cover?",
      a: "Uzbekistan's national multilevel certificate and IELTS Academic. They are different shapes — multilevel Reading is five parts and 35 questions, IELTS Academic is three passages and 40 — so each is built to its own format.",
    },
    {
      q: "How much is ready right now?",
      a: `${readyText} Listening comes next, then Writing and Speaking.`,
    },
    {
      q: "How is it marked?",
      a: "Reading and Listening are marked by machine: your answers are compared against the answer key, with the same accepted variants the official key allows, so the score is exact rather than an estimate. Writing and Speaking are marked by a teacher. You get all your scores together once every section is marked.",
    },
    {
      q: "Are the passages from past exams?",
      a: "No. Official papers are copyright and may not be resold, so every passage and question here is written for this platform, in the official format.",
    },
    {
      q: "Do I need an account?",
      a: "No. At the centre you log in by scanning a QR code with Telegram. Your result is sent to that Telegram account.",
    },
    {
      q: "What does the exam itself look like?",
      a: "Four sections sat in one exam period: Listening (6 parts, 35 questions), Reading (5 parts, 35 questions, one hour), Writing (2 tasks) and Speaking (3 parts). Each section is scored from 0 to 75 and the four are averaged — B1 is 38–50, B2 is 51–64, C1 is 65–75. There are no C2 tasks, so 75 is the top score.",
    },
  ];
}
