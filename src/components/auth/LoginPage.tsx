"use client";

// /login on the website. One card, the shared Telegram login, then back to
// wherever the student came from (?next=).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { safeNext } from "@/lib/auth/login-token";
import { TelegramLogin, type LoginActions } from "./TelegramLogin";

export function LoginPage({ actions, next }: { actions: LoginActions; next: string }) {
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
          router.replace(target);
          router.refresh();
        }}
      />
      <p className="mt-6 max-w-sm text-center text-[13px] leading-relaxed text-zinc-500">
        Logging in lets you pay for tests, take them online and see your results. Nothing is posted to your Telegram.{" "}
        <Link href="/faq" className="font-medium text-zinc-800 underline-offset-4 hover:underline">
          Questions?
        </Link>
      </p>
    </div>
  );
}
