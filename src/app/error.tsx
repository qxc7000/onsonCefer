"use client";

import Link from "next/link";
import { StatusPage } from "@/components/site/StatusPage";
import { buttonClass } from "@/components/ui/button-styles";

// Shown instead of Next.js's black screen when a page throws.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <StatusPage
      title="Something went wrong"
      text={`Try again. If it keeps happening, tell the desk${error.digest ? ` and show them this code: ${error.digest}` : ""}.`}
    >
      <button type="button" onClick={reset} className={buttonClass("primary", "md")}>
        Try again
      </button>
      <Link href="/" className={buttonClass("outline", "md")}>
        Home page
      </Link>
    </StatusPage>
  );
}
