"use client";

import { StatusPage } from "@/components/site/StatusPage";
import { buttonClass } from "@/components/ui/button-styles";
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
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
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
      </body>
    </html>
  );
}
