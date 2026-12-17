"use client";

// A short hello after logging in, then it takes itself off the screen and
// out of the URL. Nothing depends on it: if it never appears, the page is
// exactly as useful.
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import { useT } from "@/lib/i18n/client";

export function WelcomeToast({ name }: { name: string }) {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const show = params.get("welcome") === "1";
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (!show) return;
    // Take ?welcome=1 off straight away, so a reload or a shared link does
    // not greet them a second time.
    const url = new URL(window.location.href);
    url.searchParams.delete("welcome");
    window.history.replaceState(null, "", url.toString());
    const id = setTimeout(() => setGone(true), 4000);
    return () => clearTimeout(id);
  }, [show, router]);

  if (!show || gone) return null;
  return (
    <div
      role="status"
      className="ui-toast fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-sm items-center gap-3 rounded-xl bg-zinc-950 px-4 py-3 text-white shadow-[0_12px_32px_-8px_rgb(15_23_42/0.4)]"
      data-state="open"
    >
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-blue-600">
        <Check className="size-3.5" strokeWidth={3} />
      </span>
      <p className="text-sm font-medium">{t.nav.welcome(name)}</p>
    </div>
  );
}
