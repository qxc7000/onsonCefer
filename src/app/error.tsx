"use client";

import { StatusPage } from "@/components/site/StatusPage";
import { buttonClass } from "@/components/ui/button-styles";
import { useT } from "@/lib/i18n/client";
import { logout } from "./account-actions";

/**
 * Shown instead of Next.js's black screen when a page throws.
 *
 * Reload and Log out, in that order, because the two things that strand
 * somebody are a page that failed once and a session the page can no
 * longer make sense of. Both are here so neither needs the desk.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  return (
    <StatusPage
      title={t.site.error.title}
      text={`${t.site.error.body}${error.digest ? ` (${error.digest})` : ""}`}
    >
      <button type="button" onClick={reset} className={buttonClass("primary", "md")}>
        {t.site.error.reload}
      </button>
      <form action={logout}>
        <button type="submit" className={buttonClass("outline", "md")}>
          {t.nav.logout}
        </button>
      </form>
    </StatusPage>
  );
}
