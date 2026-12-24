import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { buttonClass } from "@/components/ui/button-styles";
import type { StudentResult } from "@/lib/student/result";
import type { Dict } from "@/lib/i18n/dict";

/**
 * One sitting's result.
 *
 * Built to look like the example card on the landing page, because that is
 * the picture the student was sold: the same bars, the same average and
 * level at the foot of it. Reading width (`max-w-3xl`) — it is read, not
 * worked through.
 *
 * Nothing partial is ever shown. Until every section is marked this is the
 * "Being marked" card and no number appears at all.
 */

const LEVELS: [string, string][] = [
  ["C1", "65–75"],
  ["B2", "51–64"],
  ["B1", "38–50"],
];

const card =
  "rounded-2xl bg-white ring-1 ring-zinc-950/[0.08] shadow-[0_1px_2px_rgb(15_23_42/0.04)]";

export function ResultPage({ result, t }: { result: StudentResult; t: Dict }) {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50/70 text-zinc-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <Link href="/profile" className="text-sm text-zinc-500 hover:text-zinc-900">
          ← {t.resultPage.backToProfile}
        </Link>

        <h1 className="mt-4 text-[30px] font-semibold tracking-[-0.03em] sm:text-[36px]">
          {t.resultPage.title}
        </h1>
        <p className="mt-2 text-[15px] text-zinc-500">
          {result.title} · {t.kind[result.kind]} · {result.when}
        </p>

        {result.status === "waiting" ? (
          <Waiting t={t} />
        ) : (
          <Ready result={result} t={t} />
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

/** Every state has a heading, a sentence and an action — DESIGN.md §3. */
function Waiting({ t }: { t: Dict }) {
  return (
    <div className={`${card} mt-8 p-6 sm:p-8`}>
      <div className="flex items-center gap-3">
        <span className="size-2 animate-pulse rounded-full bg-amber-500" />
        <h2 className="text-lg font-semibold text-zinc-950">{t.resultPage.beingMarked}</h2>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-zinc-600">
        {t.resultPage.beingMarkedBody}
      </p>
      <Link href="/tests" className={`${buttonClass("outline", "md")} mt-6`}>
        {t.resultPage.bookAnother}
      </Link>
    </div>
  );
}

function Ready({
  result,
  t,
}: {
  result: Extract<StudentResult, { status: "ready" }>;
  t: Dict;
}) {
  // Shown only when a section actually has no conversion, never as a
  // standing disclaimer.
  const anyApproximate = result.sections.some((s) => s.approximate && s.score75 !== null);
  const anyUnconverted = result.sections.some((s) => s.score75 === null);

  return (
    <>
      <div className={`${card} mt-8 p-6 sm:p-8`}>
        <div className="space-y-5">
          {result.sections.map((s) => (
            <div key={s.key}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-zinc-600">{t.kind[s.skill]}</span>
                <span className="font-medium tabular-nums text-zinc-950">
                  {s.score75 === null ? (
                    // No conversion: the raw mark, and never a made-up band.
                    <span className="text-zinc-600">{t.resultPage.raw(s.raw ?? 0, s.rawMax)}</span>
                  ) : (
                    <>
                      {s.score75}
                      <span className="text-zinc-400"> / 75</span>
                    </>
                  )}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-zinc-100">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{ width: s.score75 === null ? "0%" : `${(s.score75 / 75) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {result.average !== null && (
          <div className="mt-7 flex items-end justify-between border-t border-zinc-950/[0.06] pt-6">
            <div>
              <p className="text-[13px] text-zinc-500">{t.resultPage.average}</p>
              <p className="text-xl font-semibold tabular-nums text-zinc-950">{result.average}</p>
            </div>
            <div className="text-right">
              <p className="text-[13px] text-zinc-500">{t.resultPage.level}</p>
              <p className="text-[40px] font-semibold leading-none tracking-[-0.03em] text-zinc-950">
                {result.level}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className={`${card} mt-6 divide-y divide-zinc-950/[0.06] px-5`}>
        <p className="py-3 text-[13px] font-medium text-zinc-500">{t.resultPage.levels}</p>
        {LEVELS.map(([level, range]) => (
          <div key={level} className="flex items-center justify-between py-3 text-sm">
            <span className="font-semibold text-zinc-950">{level}</span>
            <span className="tabular-nums text-zinc-600">{range}</span>
          </div>
        ))}
      </div>

      {(anyApproximate || anyUnconverted) && (
        <div className="mt-6 space-y-2">
          {anyApproximate && (
            <p className="text-[13px] leading-relaxed text-zinc-500">{t.resultPage.approximate}</p>
          )}
          {anyUnconverted && (
            <p className="text-[13px] leading-relaxed text-zinc-500">{t.resultPage.noConversion}</p>
          )}
        </div>
      )}

      <Link href="/tests" className={`${buttonClass("primary", "md")} mt-8`}>
        {t.resultPage.bookAnother}
      </Link>
    </>
  );
}
