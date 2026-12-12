import { site, telegramLabel } from "@/content/site";

// The FAQ, written for the centre: you book, come in, log in with Telegram,
// and get your result in Telegram after marking. Replaces src/content/faq.ts,
// which still described practising online with instant results.

export type FaqItem = { q: string; a: string };

const where = site.city ? `at our centre in ${site.city}` : "at our centre";

export const faqItems: FaqItem[] = [
  {
    q: "Is this the official exam?",
    a: "No. It is a mock in the same format. Scores are not official results and no certificate comes from them.",
  },
  {
    q: "Where do I sit it?",
    a: `${where[0].toUpperCase()}${where.slice(1)}. Listening, Reading and Speaking are on a computer. Writing is on paper, by hand, like the real exam.`,
  },
  {
    q: "How do I book?",
    a: `Write to us on Telegram (${telegramLabel}) with your name, the day you want and which sections. We reply with your time.`,
  },
  {
    q: "Can I take just one section?",
    a: "Yes. You can book the full mock or any single section.",
  },
  {
    q: "Do I need an account?",
    a: "No. At the centre you log in by scanning a QR code with Telegram. No password. Your result is sent to that Telegram account.",
  },
  {
    q: "How is it marked, and when do I get my result?",
    a: "Listening and Reading are marked by the computer against the answer key. Writing and Speaking are marked by a teacher. Once every section you sat is marked, your scores and level come to your Telegram.",
  },
  {
    q: "What does the exam look like?",
    a: "Listening: 6 parts, 35 questions. Reading: 5 parts, 35 questions, 60 minutes. Writing: 3 tasks (1.1, 1.2 and 2), 60 minutes. Speaking: 8 questions in 4 parts (1.1, 1.2, 2 and 3), recorded. Each section is scored from 0 to 75 and the four are averaged into your level: B1 38–50, B2 51–64, C1 65–75.",
  },
  {
    q: "Are the texts from past exams?",
    a: "No. Official papers are copyrighted, so every text and question here is written for this centre, in the official format.",
  },
];
