import { Geist, Source_Serif_4 } from "next/font/google";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "onsonCefer — Multilevel English mock tests",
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The admin layout's script writes its theme classes onto <html> before
    // the first paint, which React cannot know about when it renders on the
    // server. Without this it reports a mismatch and repaints — the flicker.
    <html lang="en" className={`h-full antialiased ${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
