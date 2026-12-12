import type { Metadata } from "next";
import Link from "next/link";
import { StatusPage } from "@/components/site/StatusPage";
import { buttonClass } from "@/components/ui/button-styles";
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
    <StatusPage title="Not your section" text="Your account does not cover that part of the site.">
      <Link href={home} className={buttonClass("primary", "md")}>
        Back to your work
      </Link>
    </StatusPage>
  );
}
