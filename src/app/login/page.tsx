import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginPage } from "@/components/auth/LoginPage";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { safeNext } from "@/lib/auth/login-token";
import { currentStudentId } from "@/lib/auth/web-session";
import { pollLogin, startLogin } from "../account-actions";

export const metadata: Metadata = {
  title: "Log in — CeferMock",
  description: "Log in to CeferMock with Telegram.",
  // Nothing here is for a search engine, and a login page in results is
  // only ever a way for somebody to land on one that isn't ours.
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  // The same rule the browser uses, applied again here. A ?next= that
  // leaves the site is refused on both sides, so neither has to be the
  // only one that remembered.
  const target = safeNext(next);

  if (await currentStudentId()) redirect(target);

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="flex flex-1 items-start justify-center px-6 py-14 sm:py-20">
        <LoginPage actions={{ startLogin, pollLogin }} next={target} />
      </main>
      <SiteFooter />
    </div>
  );
}
