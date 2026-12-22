// The student's own tests, on /profile: booked, waiting, being marked, done.
// Server component, so its words come from getT rather than useT.
import Link from "next/link";
import { ArrowRight, Layers } from "lucide-react";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { getT } from "@/lib/i18n/server";
import { StatusChip, type OnlineTestItem } from "./TestList";

const card = "rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]";

export type MyTestRow = OnlineTestItem & {
  /** When it was booked, already written out in their language. */
  when: string;
  /** Where its one next action goes. */
  href: string;
  resultHref?: string;
};

/**
 * One row per booking, each with the single thing to do next.
 *
 * A list of states with no action in it is a list somebody has to
 * interpret. Every row here ends in one button, and which button it is
 * follows from the state rather than from the student working it out.
 */
export async function MyTests({ rows }: { rows: MyTestRow[] }) {
  const t = await getT();

  const action = (r: MyTestRow) => {
    switch (r.status) {
      case "done":
        return { label: t.status.seeResult, primary: true, href: r.resultHref ?? r.href };
      case "booked":
        return { label: t.status.start, primary: true, href: r.href };
      case "in_progress":
        return { label: t.status.continue, primary: true, href: r.href };
      case "awaiting":
        return { label: t.status.continuePay, primary: true, href: r.href };
      case "rejected":
        return { label: t.status.resend, primary: true, href: r.href };
      default:
        return { label: t.tests.open, primary: false, href: r.href };
    }
  };

  return (
    <>
      <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-zinc-950">{t.nav.myTests}</h2>

      {rows.length === 0 ? (
        <div className={cx(card, "mt-3 px-6 py-10 text-center")}>
          <span className="mx-auto grid size-10 place-items-center rounded-full bg-zinc-50 text-zinc-400 ring-1 ring-zinc-950/5">
            <Layers className="size-5" />
          </span>
          <p className="mt-3 text-[15px] font-medium text-zinc-900">{t.tests.mineNone}</p>
          <p className="mt-1 text-sm text-zinc-500">{t.site.profile.noResultsBody}</p>
          <Link href="/book" className={buttonClass("primary", "md", "mt-4")}>
            {t.nav.book}
            <ArrowRight />
          </Link>
        </div>
      ) : (
        <ul className={cx(card, "mt-3 divide-y divide-zinc-950/[0.06] overflow-hidden")}>
          {rows.map((r) => {
            const a = action(r);
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                <div className="min-w-0 flex-1">
                  {/* The mock's name, then the section beside the date —
                      never "Listening · Mock 1 — Listening". */}
                  <p className="text-[15px] font-medium break-words text-zinc-950">{r.title}</p>
                  <p className="text-[13px] text-zinc-500">
                    {t.kind[r.kind]} · {r.when}
                  </p>
                </div>
                <StatusChip status={r.status} />
                <Link href={a.href} className={buttonClass(a.primary ? "primary" : "outline", "sm")}>
                  {a.label}
                  <ArrowRight />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
