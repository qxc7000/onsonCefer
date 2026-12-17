import { Geist, Source_Serif_4 } from "next/font/google";
import type { Metadata } from "next";
import { LanguageGate } from "@/components/i18n/Language";
import { LangProvider } from "@/lib/i18n/client";
import { chosenLang, getLang } from "@/lib/i18n/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "CeferMock — Multilevel English mock tests",
  description:
    "Multilevel CEFR mock exams at our centre: Listening, Reading, Writing and Speaking on real exam timing. Your result comes to your Telegram.",
};

/**
 * A serif for the exam's own words.
 *
 * A reading passage set in the interface's sans reads as part of the
 * interface. In serif it reads as a passage — which is what a candidate
 * sees on paper, and what the author should see while writing it.
 */
/**
 * The interface's own typeface. Set as --font-sans so Tailwind's `font-sans`
 * resolves to it everywhere, rather than each screen naming a font.
 */
const sans = Geist({
  subsets: ["latin"],
  // Not "--font-sans": that is the Tailwind theme token below, and defining
  // it in terms of itself resolves to nothing.
  variable: "--font-geist",
  display: "swap",
});

const serif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-exam",
  display: "swap",
});

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Uzbek until somebody says otherwise, and the gate asks the first time.
  // Both of its buttons close it, so it can never be the thing a visitor
  // is stuck behind.
  const chosen = await chosenLang();
  const lang = await getLang();

  return (
    // The admin layout's script writes its theme classes onto <html> before
    // the first paint, which React cannot know about when it renders on the
    // server. Without this it reports a mismatch and repaints — the flicker.
    <html lang={lang} className={`h-full antialiased ${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <LangProvider lang={lang}>
          {children}
          <LanguageGate show={chosen === null} />
        </LangProvider>
      </body>
    </html>
  );
}
