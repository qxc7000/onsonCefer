import type { Metadata } from "next";
import { signIn } from "@/lib/admin/actions";

export const metadata: Metadata = { title: "Admin sign in — onsonCefer" };

export default async function LoginPage({
  searchParams,
}: PageProps<"/admin/login">) {
  const params = await searchParams;
  const failed = params.error === "1";
  const next = typeof params.next === "string" ? params.next : "/admin";

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-14">
      <h1 className="text-[26px] font-medium tracking-[-0.03em]">Admin</h1>
      <p className="mt-2 text-[14px] text-muted">
        One password, set in the server environment.
      </p>

      <form action={signIn} className="mt-8">
        <input type="hidden" name="next" value={next} />
        <label htmlFor="password" className="block text-[13.5px] font-medium">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoFocus
          autoComplete="current-password"
          className="mt-2 w-full rounded-site border border-field bg-panel px-3 py-2.5 text-[15px]"
        />
        {failed && (
          <p className="mt-3 text-[13.5px] font-medium text-red-600">
            That password is not right.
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
