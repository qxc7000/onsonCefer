import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "onsonCefer — Multilevel English mock tests",
  description:
    "Mock tests for the Uzbek national multilevel English exam: Listening, Reading, Writing and Speaking, scored on the 0–75 scale.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
