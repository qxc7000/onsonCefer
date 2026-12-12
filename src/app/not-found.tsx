import type { Metadata } from "next";
import Link from "next/link";
import { currentSession } from "@/lib/admin/auth";
import { homeFor } from "@/lib/admin/roles";
import { Button, Card } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Page not found — onsonCefer" };

/**
 * Next's own 404 is a black screen with no way back, which is where a wrong
 * URL used to leave people. Signed-in staff are sent to their own home
 * rather than the landing page, the same way /forbidden does it.
 */
export default async function NotFound() {
  const session = await currentSession();
  const home = session ? homeFor(session.role) : "/";
  const label = session ? "Back to your work" : "Back to the home page";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-14">
      <Card className="p-7">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-zinc-950">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          That address does not exist.
        </p>
        <Link href={home} className="mt-6 inline-block">
          <Button variant="primary">{label}</Button>
        </Link>
      </Card>
    </main>
  );
}
