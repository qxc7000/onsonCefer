// /profile: who you are, your results, and log out. Server component.
// When online tests are switched on, the "Your tests" list from tests-flow
// (MyTests rows) goes in the `tests` slot.
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, BarChart3, LogOut, Send } from "lucide-react";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { Avatar, type Account } from "./AccountMenu";
import type { TestKind } from "@/lib/i18n/dict";
import { getT } from "@/lib/i18n/server";

const card = "rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]";

export type ResultRow = {
  id: string;
  /** The mock's name, "Mock 1". Never with the section in it. */
  title: string;
  /** Which sections it was, shown as a label beside the date. */
  kind: TestKind;
  when: string;
  /** "waiting" while any section is unmarked; nothing is shown until all are marked. */
  status: "waiting" | "ready";
  score?: number;
  level?: string;
};

export async function ProfilePage({
  account,
  since,
  results,
  tests,
  logout,
}: {
  account: Account;
  /** e.g. "16 December 2026" */
  since: string;
  results: ResultRow[];
  /** Optional: the paid tests list, once online tests exist. */
  tests?: ReactNode;
  logout: () => Promise<void>;
}) {
  const t = await getT();
  return (
    <>
      {/* On a phone this stacks: avatar, name, details, then Log out across
          the width. Side by side it would squeeze the name into a column
          two words wide and cut it — "Sardo…" was what the audit found. */}
      <div className={cx(card, "flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:gap-5")}>
        <Avatar account={account} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-balance break-words text-zinc-950">{account.name}</h1>
          <p className="mt-1 flex flex-col gap-x-3 gap-y-1 text-sm text-zinc-500 sm:flex-row sm:flex-wrap sm:items-center">
            {account.username ? (
              <span className="inline-flex items-center gap-1.5">
                <Send className="size-3.5 shrink-0 text-blue-600" />@{account.username}
              </span>
            ) : null}
            <span>{t.site.profile.since(since)}</span>
          </p>
        </div>
        <form action={logout} className="w-full sm:w-auto">
          <button type="submit" className={buttonClass("outline", "md", "w-full sm:w-auto")}>
            <LogOut />
            {t.nav.logout}
          </button>
        </form>
      </div>

      {tests ? <div className="mt-8">{tests}</div> : null}

      <section className="mt-8">
        <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-zinc-950">{t.site.profile.results}</h2>
        {results.length === 0 ? (
          <div className={cx(card, "mt-3 px-6 py-10 text-center")}>
            <span className="mx-auto grid size-10 place-items-center rounded-full bg-zinc-50 text-zinc-400 ring-1 ring-zinc-950/5">
              <BarChart3 className="size-5" />
            </span>
            <p className="mt-3 text-[15px] font-medium text-zinc-900">{t.site.profile.noResults}</p>
            <p className="mt-1 text-sm text-zinc-500">{t.site.profile.noResultsBody}</p>
            <Link href="/#how" className={buttonClass("outline", "md", "mt-4")}>
              {t.site.profile.howItWorks}
              <ArrowRight />
            </Link>
          </div>
        ) : (
          <ul className={cx(card, "mt-3 divide-y divide-zinc-950/[0.06] overflow-hidden")}>
            {results.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/results/${r.id}`}
                  className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-zinc-50"
                >
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium break-words text-zinc-950">{r.title}</p>
                  <p className="text-[13px] text-zinc-500">
                    {t.kind[r.kind]} · {r.when}
                  </p>
                </div>
                {r.status === "waiting" ? (
                  <span className="rounded-md bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-600">{t.site.profile.beingMarked}</span>
                ) : (
                  <div className="text-right">
                    <p className="text-[17px] font-semibold tabular-nums text-zinc-950">
                      {r.score ?? "—"}
                      <span className="text-[13px] font-medium text-zinc-400"> / 75</span>
                    </p>
                    {r.level ? <p className="text-[12px] font-semibold text-blue-700">{r.level}</p> : null}
                  </div>
                )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
