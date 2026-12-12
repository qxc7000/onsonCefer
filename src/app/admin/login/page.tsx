import type { Metadata } from "next";
import { signIn } from "@/lib/admin/actions";
import { Card, Field, Input } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Sign in — onsonCefer" };

/**
 * The door to the panel, drawn in the panel's own colours.
 *
 * It used to wear the public site's yellow, which made the first thing a
 * member of staff saw look like a different product from the second.
 */
export default async function LoginPage({
  searchParams,
}: PageProps<"/admin/login">) {
  const params = await searchParams;
  const failed = params.error === "1";
  const next = typeof params.next === "string" ? params.next : "";

  return (
    <div className="grid min-h-screen place-items-center bg-zinc-50 p-6 text-zinc-900 antialiased">
      <Card className="w-full max-w-[380px] p-7">
        <div className="mb-6 flex items-center gap-2 font-semibold">
          <span className="grid h-[26px] w-[26px] place-items-center rounded-md bg-zinc-900 text-[11px] font-bold text-white">
            oC
          </span>
          onsonCefer
        </div>

        <h1 className="text-2xl font-semibold tracking-[-0.02em]">Sign in</h1>
        <p className="mt-1 mb-6 text-[13px] text-zinc-500">
          For centre staff. Students sign in on the exam computers with
          Telegram.
        </p>

        <form action={signIn}>
          <input type="hidden" name="next" value={next} />
          <Field label="Login">
            <Input
              name="login"
              type="text"
              required
              autoFocus
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="username"
            />
          </Field>
          <Field label="Password">
            <Input
              name="password"
              type="password"
              required
              autoComplete="current-password"
            />
          </Field>

          {failed && (
            /* One message for both halves: saying which was wrong would tell
               an attacker which logins exist. */
            <p className="mb-3 text-[13px] font-medium text-red-600">
              That login and password do not match.
            </p>
          )}

          <button
            type="submit"
            className="mt-1 inline-flex h-[34px] w-full items-center justify-center rounded-md bg-blue-600 px-3 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            Sign in
          </button>
        </form>
      </Card>
    </div>
  );
}
