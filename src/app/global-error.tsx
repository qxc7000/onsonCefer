"use client";

import { StatusPage } from "@/components/site/StatusPage";
import { buttonClass } from "@/components/ui/button-styles";
import { useT } from "@/lib/i18n/client";
import { logout } from "./account-actions";
import "./globals.css";

/**
 * The last resort: an error in the root layout itself, which error.tsx
 * sits inside and so cannot catch.
 *
 * It replaces the whole document, so it brings its own <html> and <body>
 * and its own stylesheet — without that import it would render as unstyled
 * text on white, which is not much better than the blank screen it exists
 * to replace.
 *
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // No provider above this — it replaces the root layout — so useT falls
  // back to Uzbek. Better the wrong one of the two than English only.
  const t = useT();
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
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
      </body>
    </html>
  );
}
