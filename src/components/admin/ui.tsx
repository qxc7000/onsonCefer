import type { ReactNode } from "react";

/** Shared pieces for the admin pages, so every screen has the same rhythm. */

export function PageHeader({
  back,
  eyebrow,
  title,
  actions,
}: {
  back?: ReactNode;
  eyebrow?: string;
  title: string;
  actions?: ReactNode;
}) {
  return (
    <div className="border-b border-line pb-6">
      {back}
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          {eyebrow && (
            <p className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
              {eyebrow}
            </p>
          )}
          <h1 className="mt-1 text-[30px] font-medium tracking-[-0.035em]">
            {title}
          </h1>
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Section({
  title,
  count,
  hint,
  action,
  children,
}: {
  title: string;
  count?: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-baseline gap-2.5">
          <span className="text-[17px] font-semibold tracking-[-0.02em]">
            {title}
          </span>
          {count && (
            <span className="rounded-full bg-tint px-2.5 py-0.5 text-[12px] font-medium text-muted">
              {count}
            </span>
          )}
        </h2>
        {action}
      </div>
      {hint && (
        <p className="mt-2 max-w-2xl text-[13px] leading-6 text-muted">
          {hint}
        </p>
      )}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** A bordered panel. `tone="quiet"` for grouping, `"raised"` for editable rows. */
export function Card({
  children,
  tone = "raised",
  className = "",
}: {
  children: ReactNode;
  tone?: "raised" | "quiet";
  className?: string;
}) {
  // Quiet is a recessed well inside a card; raised is a card in its own right.
  const base = tone === "quiet" ? "a-well" : "a-card !p-0";
  return <div className={`${base} ${className}`}>{children}</div>;
}

/** Label above a control, in the same quiet style everywhere. */
export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="text-[12px] font-semibold tracking-[0.04em] text-muted uppercase">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-muted">{hint}</span>}
    </label>
  );
}

/** The footer strip of an editable card: delete on the left, save on the right. */
export function CardActions({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-b-[20px] border-t border-line bg-[var(--tint)] px-4 py-3 ${className}`}
    >
      {children}
    </div>
  );
}

export const input = "a-input mt-1.5";

export const mono = `${input} font-mono text-[13.5px]`;

export const primary = "a-btn a-btn--primary a-btn--sm";

export const secondary = "a-btn a-btn--ghost a-btn--sm";

export const danger =
  "a-btn a-btn--sm text-[var(--bad)] hover:bg-[var(--bad-bg)]";
