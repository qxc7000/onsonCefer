"use client";

// /login on the website. One card, the shared Telegram login, then back to
// wherever the student came from (?next=).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { safeNext } from "@/lib/auth/login-token";
import { useT } from "@/lib/i18n/client";
import { LoginHelp } from "./LoginHelp";
import { TelegramLogin, type LoginActions } from "./TelegramLogin";

export function LoginPage({ actions, next }: { actions: LoginActions; next: string }) {
  const t = useT();
  const router = useRouter();
  // Only same-site paths, so ?next= can't send anyone elsewhere. The
  // server checks it too, with this same rule — neither side is trusted
  // to be the only one that did.
  const target = safeNext(next);
  return (
    <div className="flex flex-col items-center">
      <TelegramLogin
        actions={actions}
        onDone={() => {
          // ?welcome=1 so the page they land on can say hello, and refresh
          // so the header shows their avatar straight away rather than
          // after the next navigation.
          router.replace(target + (target.includes("?") ? "&" : "?") + "welcome=1");
          router.refresh();
        }}
      />
      <p className="mt-6 max-w-sm text-center text-[13px] leading-relaxed text-zinc-500">
        {t.login.why}{" "}
        <Link href="/faq" className="font-medium text-zinc-800 underline-offset-4 hover:underline">
          {t.site.faq.title}
        </Link>
      </p>
      <LoginHelp />
    </div>
  );
}
