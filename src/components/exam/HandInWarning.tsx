"use client";

// The "Hand in?" question for every paid section, online and at the centre.
// Use it in place of ConfirmFinish. All answered: a plain question. Some
// missing: the count in amber. Fewer than half: a red warning, and "Go back"
// becomes the big button while "Hand in anyway" is small.
import { useEffect } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { buttonClass, cx } from "@/components/ui/button-styles";
import { useReveal } from "@/components/ui/reveal";
import { useT } from "@/lib/i18n/client";

export function HandInWarning({
  open,
  answered,
  total,
  busy,
  onBack,
  onHandIn,
}: {
  open: boolean;
  answered: number;
  total: number;
  busy?: boolean;
  onBack: () => void;
  onHandIn: () => void;
}) {
  const t = useT();
  const r = useReveal(open);
  const level = answered >= total ? "ok" : answered * 2 >= total ? "some" : "few";

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && !busy && onBack();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, busy, onBack]);

  if (!r.rendered) return null;
  return (
    <div className="ui-backdrop fixed inset-0 z-50 grid place-items-center bg-zinc-950/40 p-4" {...r.props} onClick={() => !busy && onBack()}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="handin-title"
        onClick={(e) => e.stopPropagation()}
        className={cx("ui-pop w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-zinc-950/10", level === "few" && "ring-2 ring-red-600/40")}
        data-state={open ? "open" : "closed"}
      >
        {level !== "ok" ? (
          <span className={cx("mb-4 grid size-11 place-items-center rounded-full", level === "few" ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600")}>
            <AlertTriangle className="size-5" />
          </span>
        ) : null}
        <h2 id="handin-title" className="text-[19px] font-semibold tracking-[-0.01em] text-zinc-950">
          {t.handIn.title}
        </h2>
        <p className={cx("mt-2 text-[15px] leading-relaxed", level === "few" ? "font-medium text-red-700" : "text-zinc-600")}>
          {level === "few" ? t.handIn.emptyWarn(answered, total) : t.handIn.body(answered, total)}
        </p>
        {level !== "ok" ? <p className="mt-2 text-[14px] font-semibold text-zinc-900">{t.handIn.noRefund}</p> : null}

        {level === "few" ? (
          <div className="mt-6 flex flex-col gap-2">
            <button type="button" autoFocus onClick={onBack} disabled={busy} className={buttonClass("primary", "lg", "w-full")}>
              {t.handIn.goBack}
            </button>
            <button type="button" onClick={onHandIn} disabled={busy} className="mx-auto h-9 px-3 text-[13px] font-medium text-red-600 underline-offset-4 hover:underline disabled:opacity-50">
              {busy ? <Loader2 className="mr-1.5 inline size-3.5 animate-spin" /> : null}
              {t.handIn.handInAnyway}
            </button>
          </div>
        ) : (
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onBack} disabled={busy} className={buttonClass("outline", "lg")}>
              {t.handIn.goBack}
            </button>
            <button type="button" autoFocus onClick={onHandIn} disabled={busy} className={buttonClass("primary", "lg")}>
              {busy ? <Loader2 className="animate-spin" /> : null}
              {t.handIn.handIn}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
