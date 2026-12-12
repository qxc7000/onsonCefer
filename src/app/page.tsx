import type { Metadata } from "next";
import { BookBar, SiteFooter, SiteHeader } from "@/components/site/chrome";
import { Book, Exam, Hero, How, Result } from "@/components/site/landing";

export const metadata: Metadata = {
  title: "onsonCefer — Multilevel CEFR mock exam",
  description:
    "Sit a full Multilevel CEFR mock at our centre: Listening, Reading, Writing and Speaking on real exam timing. Your result comes to your Telegram.",
};

/** The landing page. Same components and colours as the rest of the product. */
export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-zinc-900">
      <SiteHeader />
      <main className="flex-1">
        <Hero />
        <Exam />
        <How />
        <Result />
        <Book />
      </main>
      <SiteFooter />
      <BookBar />
    </div>
  );
}
