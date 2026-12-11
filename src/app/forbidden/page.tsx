import type { Metadata } from "next";
import Link from "next/link";
import { currentSession } from "@/lib/admin/auth";
import { homeFor } from "@/lib/admin/roles";

export const metadata: Metadata = { title: "Not your section — onsonCefer" };

/**
 * Where a signed-in teacher lands if they reach for the other section's work.
 * Deliberately says nothing about what is over there.
 */
export default async function ForbiddenPage() {
  const session = await currentSession();
  const home = session ? homeFor(session.role) : "/admin/login";

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-14">
      <h1 className="text-[26px] font-medium tracking-[-0.03em]">
        Not your section
      </h1>
      <p className="mt-2 text-[14px] text-muted">
        Your account does not cover that part of the site.
      </p>
      <Link
        href={home}
        className="mt-6 w-full rounded-full bg-accent px-6 py-3 text-center text-[14.5px] font-medium text-accent-ink transition-colors hover:bg-accent-hover"
      >
        Back to your work
      </Link>
    </main>
  );
}
