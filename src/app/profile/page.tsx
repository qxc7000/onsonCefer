import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProfilePage } from "@/components/auth/ProfilePage";
import { WelcomeToast } from "@/components/auth/WelcomeToast";
import { MyTests } from "@/components/online/MyTests";
import { myBookings } from "@/lib/booking/mine";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { getAccount, currentStudentId } from "@/lib/auth/web-session";
import { prisma } from "@/lib/db/client";
import { resultsFor } from "@/lib/student/results";
import { fullDate } from "@/lib/i18n/dates";
import { getLang } from "@/lib/i18n/server";
import { logout } from "../account-actions";

export const metadata: Metadata = {
  title: "Your profile — CeferMock",
  description: "Your CeferMock account and your mock results.",
  // A student's own page. Never in a search result.
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function Profile() {
  const studentId = await currentStudentId();
  if (!studentId) redirect("/login?next=%2Fprofile");

  const account = await getAccount();
  // The session outlived the student row — nothing to show, and nothing
  // the page could honestly put on the screen.
  if (!account) redirect("/login?next=%2Fprofile");

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { createdAt: true },
  });
  const lang = await getLang();
  const results = await resultsFor(studentId, lang);
  const bookings = await myBookings(studentId);

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <ProfilePage
          account={account}
          since={fullDate(student?.createdAt ?? new Date(), lang)}
          results={results}
          tests={<MyTests rows={bookings} />}
          logout={logout}
        />
      </main>
      <SiteFooter />
      <Suspense>
        <WelcomeToast name={account.name.split(" ")[0]} />
      </Suspense>
    </div>
  );
}
