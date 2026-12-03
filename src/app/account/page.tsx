import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Sign in — onsonCefer",
};

/**
 * Placeholder. There is no authentication yet, and this page says so rather
 * than showing a sign-in form that cannot work.
 */
export default function AccountPage() {
  return (
    <>
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-14">
        <h1 className="text-[32px] font-medium tracking-[-0.035em]">
          Accounts are not ready yet
        </h1>
        <p className="mt-4 max-w-xl text-[15px] leading-[1.6] text-muted">
          There is no sign-in because there is nothing yet to sign in to.
          Reading and Listening are marked in your browser and not kept. Writing
          and Speaking are saved when you submit them, and the link you get at
          the end is the only way back to them — so keep it if you want to read
          your answers again.
        </p>
        <Link
          href="/test"
          className="mt-7 inline-block rounded-full bg-accent px-6 py-3 text-[14.5px] font-medium text-accent-ink transition-colors hover:bg-accent-hover"
        >
          Take a test instead
        </Link>
      </main>
    </>
  );
}
