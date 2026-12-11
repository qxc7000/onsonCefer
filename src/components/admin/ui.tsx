// Shared UI primitives for the admin panel. Copy the look from here; do not restyle per page.
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

export function cn(...c: Array<string | false | null | undefined>) {
  return c.filter(Boolean).join(" ");
}

type BtnVariant = "primary" | "outline" | "ghost" | "danger";
type BtnSize = "md" | "sm" | "icon" | "icon-sm";

const btnBase =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 " +
  "disabled:pointer-events-none disabled:opacity-45";
const btnVariant: Record<BtnVariant, string> = {
  primary: "bg-blue-600 text-white shadow-sm hover:bg-blue-700",
  outline: "border border-zinc-200 bg-white text-zinc-900 shadow-sm hover:bg-zinc-100",
  ghost: "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900",
  danger: "text-red-600 hover:bg-red-50",
};
const btnSize: Record<BtnSize, string> = {
  md: "h-[34px] px-3 text-[13px]",
  sm: "h-7 px-2.5 text-xs",
  icon: "h-[34px] w-[34px] text-zinc-500 hover:text-zinc-900",
  "icon-sm": "h-7 w-7 text-zinc-500 hover:text-zinc-900",
};

export function Button({
  variant = "outline",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: BtnSize }) {
  return <button type="button" className={cn(btnBase, btnVariant[variant], btnSize[size], className)} {...props} />;
}

type BadgeTone = "neutral" | "done" | "action" | "solid" | "danger";
const badgeTone: Record<BadgeTone, string> = {
  neutral: "border-zinc-200 text-zinc-500",
  done: "border-blue-200 bg-blue-50 text-blue-700",
  action: "border-amber-300 bg-amber-50 text-amber-700",
  solid: "border-blue-600 bg-blue-600 text-white",
  danger: "border-red-200 bg-red-50 text-red-600",
};
export function Badge({ tone = "neutral", children, className, title }: { tone?: BadgeTone; children: ReactNode; className?: string; title?: string }) {
  return (
    <span
      title={title}
      className={cn("inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full border px-2 text-xs font-medium", badgeTone[tone], className)}
    >
      {children}
    </span>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-lg border border-zinc-200 bg-white shadow-sm", className)}>{children}</div>;
}

const fieldBase =
  "block h-[34px] rounded-md border border-zinc-200 bg-white px-2.5 text-sm text-zinc-900 shadow-sm outline-none " +
  "placeholder:text-zinc-400 focus:border-blue-600 focus:ring-3 focus:ring-blue-600/20 disabled:bg-zinc-100 disabled:text-zinc-500 disabled:shadow-none";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, className ?? "w-full")} {...props} />;
}

const CHEVRON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2371717a' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")";

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        fieldBase,
        !className && "w-full",
        "appearance-none bg-no-repeat pr-8",
        className,
      )}
      {...props}
      style={{ backgroundImage: CHEVRON, backgroundPosition: "right 8px center", ...props.style }}
    >
      {children}
    </select>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="mb-3.5 last:mb-0">
      <label className="mb-1.5 block text-[13px] font-medium text-zinc-900">{label}</label>
      {children}
      {hint ? <p className="mt-1.5 text-xs text-zinc-500">{hint}</p> : null}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  full,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
  full?: boolean;
}) {
  return (
    <div className={cn("gap-0.5 rounded-[7px] bg-zinc-100 p-[3px]", full ? "flex" : "inline-flex flex-wrap")}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "h-[26px] whitespace-nowrap rounded-[5px] px-2.5 text-[13px] font-medium transition-colors",
            full && "flex-1",
            value === o.value ? "bg-white text-zinc-900 shadow-[0_1px_3px_rgb(0_0_0/0.1)]" : "text-zinc-500 hover:text-zinc-900",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <h1 className="text-[22px] font-semibold tracking-tight text-zinc-900">{title}</h1>
      <div className="flex-1" />
      {children}
    </div>
  );
}

export function Toast({ message }: { message: string | null }) {
  return (
    <div
      role="status"
      className={cn(
        "pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-zinc-900 px-4 py-2.5 text-[13px] font-medium text-white shadow-xl transition-opacity",
        message ? "opacity-100" : "opacity-0",
      )}
    >
      {message}
    </div>
  );
}
