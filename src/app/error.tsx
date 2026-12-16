"use client";

import { StatusPage } from "@/components/site/StatusPage";
import { buttonClass } from "@/components/ui/button-styles";
import { logout } from "./account-actions";

/**
 * Shown instead of Next.js's black screen when a page throws.
 *
 * Reload and Log out, in that order, because the two things that strand
 * somebody are a page that failed once and a session the page can no
 * longer make sense of. Both are here so neither needs the desk.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <StatusPage
      title="Something went wrong"
      text={`Reload the page. If it keeps happening, log out and in again — or tell the desk${error.digest ? ` and show them this code: ${error.digest}` : ""}.`}
    >
      <button type="button" onClick={reset} className={buttonClass("primary", "md")}>
        Reload
      </button>
      <form action={logout}>
        <button type="submit" className={buttonClass("outline", "md")}>
          Log out
        </button>
      </form>
    </StatusPage>
  );
}
