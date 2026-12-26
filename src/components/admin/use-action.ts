"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/lib/admin/result";

/**
 * Run a server action, say what happened, and refresh.
 *
 * Every admin view had its own copy of this, and they behaved
 * differently: some showed a success toast whether or not anything had
 * happened, some caught a thrown message that a production build had
 * already stripped. One hook, so a refusal always reaches the owner and
 * always reads as the sentence the server wrote.
 */
export function useAction(say: (message: string, tone?: "ok" | "error") => void) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  const run = useCallback(
    async <T>(
      key: string,
      action: () => Promise<ActionResult<T>>,
      options: { ok?: string; onDone?: (value: T | undefined) => void } = {},
    ): Promise<boolean> => {
      setBusy(key);
      try {
        const result = await action();
        if (!result.ok) {
          say(result.error, "error");
          return false;
        }
        router.refresh();
        if (options.ok) say(options.ok);
        options.onDone?.(result.value as T | undefined);
        return true;
      } catch (error) {
        // A thrown error is a fault, not a refusal: the message may well
        // be useless in production, so it is reported as what it is.
        say(error instanceof Error && error.message ? error.message : "Something went wrong.", "error");
        return false;
      } finally {
        setBusy(null);
      }
    },
    [router, say],
  );

  return { run, busy, isBusy: (key: string) => busy === key };
}
