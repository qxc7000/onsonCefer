"use client";

import Link from "next/link";
import { Button, Card } from "@/components/admin/ui";

/**
 * The last stop for anything thrown while rendering. Without it the browser
 * shows Next's unstyled error screen, which says nothing a candidate or an
 * operator can act on.
 *
 * Must be a Client Component, and deliberately does not show
 * `error.message`: it can carry database detail, and in production React
 * replaces it with a digest anyway.
 */
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-14">
      <Card className="p-7">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-zinc-950">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          The page did not load. Try again, and tell the desk if it keeps
          happening.
        </p>
        <div className="mt-6 flex gap-2">
          <Button variant="primary" onClick={reset}>Try again</Button>
          <Link href="/">
            <Button variant="outline">Back to the home page</Button>
          </Link>
        </div>
      </Card>
    </main>
  );
}
