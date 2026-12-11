import type { Metadata } from "next";
import { signIn } from "@/lib/admin/actions";

export const metadata: Metadata = { title: "Sign in — onsonCefer" };

const FIELD =
  "mt-2 w-full rounded-site border border-field bg-panel px-3 py-2.5 text-[15px]";

export default async function LoginPage({
  searchParams,
}: PageProps<"/admin/login">) {
  const params = await searchParams;
  const failed = params.error === "1";
  const next = typeof params.next === "string" ? params.next : "";

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-14">
      <h1 className="text-[26px] font-medium tracking-[-0.03em]">Sign in</h1>
      <p className="mt-2 text-[14px] text-muted">
        For centre staff. Students sign in on the exam computers with Telegram.
      </p>

      <form action={signIn} className="mt-8">
        <input type="hidden" name="next" value={next} />

        <label htmlFor="login" className="block text-[13.5px] font-medium">
          Login
        </label>
        <input
          id="login"
          name="login"
          type="text"
          required
          autoFocus
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="username"
          className={FIELD}
        />

        <label
          htmlFor="password"
          className="mt-5 block text-[13.5px] font-medium"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className={FIELD}
        />

        {failed && (
          /* One message for both halves: saying which was wrong would tell an
             attacker which logins exist. */
          <p className="mt-3 text-[13.5px] font-medium text-red-600">
            That login and password do not match.
          </p>
        )}

        <button
          type="submit"
          className="mt-6 w-full rounded-full bg-accent px-6 py-3 text-[14.5px] font-medium text-accent-ink transition-colors hover:bg-accent-hover"
        >
          Sign in
        </button>
      </form>
    </main>
  );
}
