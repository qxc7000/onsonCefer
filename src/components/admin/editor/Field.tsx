import type { ReactNode } from "react";

/**
 * A labelled control with an optional note under it.
 *
 * Every control in the panel is built this way, so the label, the spacing
 * and the hint are decided once rather than per field.
 */
export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`field ${className}`}>
      <span className="lbl">{label}</span>
      {children}
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}
