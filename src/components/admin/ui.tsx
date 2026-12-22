// Shared UI primitives for the admin panel, in the shadcn/ui · Origin UI style.
// Every screen builds from these. Do not restyle per page.
"use client";
import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { AlertCircle, CheckCircle2, ChevronDown } from "lucide-react";
import { btnBase, btnSize, btnVariant, type BtnSize, type BtnVariant } from "@/components/ui/button-styles";
import { cn } from "@/lib/cn";

// Re-exported so the client components that import it from here keep
// working. A **server** component must import it from @/lib/cn instead:
// nothing exported from a "use client" file may be called on the server.
export { cn };

/* ---------- Button ---------- */
// Styles live in components/ui/button-styles.ts so server pages can use them
// too — a <Link> on the landing page is styled from the same table as this.

export function Button({
  variant = "outline",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: BtnSize }) {
  return <button type="button" className={cn(btnBase, btnVariant[variant], btnSize[size], className)} {...props} />;
}

/* ---------- Badge ---------- */
type BadgeTone = "neutral" | "done" | "action" | "solid" | "danger" | "muted";
const badgeTone: Record<BadgeTone, string> = {
  neutral: "bg-white text-zinc-700 ring-zinc-950/10",
  muted: "bg-zinc-100 text-zinc-600 ring-transparent",
  done: "bg-blue-50 text-blue-700 ring-blue-600/15",
  action: "bg-amber-50 text-amber-800 ring-amber-600/20",
  solid: "bg-blue-600 text-white ring-blue-700/60",
  danger: "bg-red-50 text-red-700 ring-red-600/15",
};
const dotTone: Record<BadgeTone, string> = {
  neutral: "bg-zinc-400",
  muted: "bg-zinc-400",
  done: "bg-blue-500",
  action: "bg-amber-500",
  solid: "bg-white",
  danger: "bg-red-500",
};
export function Badge({
  tone = "neutral",
  dot,
  children,
  className,
  title,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-medium tabular-nums ring-1 ring-inset [&_svg]:size-3",
        badgeTone[tone],
        className,
      )}
    >
      {dot ? <span className={cn("size-1.5 rounded-full", dotTone[tone])} /> : null}
      {children}
    </span>
  );
}

/* ---------- Card ---------- */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]", className)}>
      {children}
    </div>
  );
}

/* ---------- Inputs ---------- */
const fieldBase =
  "block h-9 rounded-lg bg-white px-3 text-sm text-zinc-900 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-inset ring-zinc-950/10 outline-none transition-shadow " +
  "placeholder:text-zinc-400 hover:ring-zinc-950/20 focus:ring-2 focus:ring-blue-600 disabled:bg-zinc-50 disabled:text-zinc-500 disabled:shadow-none";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, className ?? "w-full")} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cn("relative", className ?? "w-full")}>
      <select className={cn(fieldBase, "w-full appearance-none pr-9")} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
    </div>
  );
}

/**
 * A multi-line field.
 *
 * Its height is its rows, not the 36px a one-line field wants: without
 * that every box in the panel is two lines tall and a Listening script
 * has to be scrolled to be read, which is most of it.
 */
export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldBase, "h-auto min-h-[72px] resize-y py-2 leading-relaxed", className ?? "w-full")} {...props} />;
}

/**
 * The panel of a popover: the menu under New paper, the paper settings.
 * Pair it with useReveal, which gives it its opening and a way out.
 */
export const popClass =
  "absolute right-0 top-[calc(100%+6px)] z-20 w-80 rounded-2xl bg-white p-4 shadow-[0_10px_30px_rgb(15_23_42/0.14)] ring-1 ring-zinc-950/10";

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="mb-4 last:mb-0">
      <label className="mb-1.5 block text-sm font-medium text-zinc-900">{label}</label>
      {children}
      {hint ? <p className="mt-1.5 text-[13px] text-zinc-500">{hint}</p> : null}
    </div>
  );
}

/* ---------- Segmented (tabs-style) ---------- */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  full,
}: {
  value: T;
  options: Array<{ value: T; label: string; disabled?: boolean; title?: string }>;
  onChange: (v: T) => void;
  full?: boolean;
}) {
  return (
    <div className={cn("gap-0.5 rounded-lg bg-zinc-100 p-0.5 ring-1 ring-inset ring-zinc-950/5", full ? "flex" : "inline-flex flex-wrap")}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          disabled={o.disabled}
          title={o.title}
          className={cn(
            "h-8 whitespace-nowrap rounded-md px-3 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/40",
            "disabled:pointer-events-none disabled:opacity-40",
            full && "flex-1",
            value === o.value ? "bg-white text-zinc-900 shadow-[0_1px_2px_rgb(15_23_42/0.08)] ring-1 ring-zinc-950/5" : "text-zinc-500 hover:text-zinc-900",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Page header ---------- */
export function PageHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-zinc-950">{title}</h1>
        {description ? <p className="mt-1 text-sm text-zinc-500">{description}</p> : null}
      </div>
      <div className="flex-1" />
      {children}
    </div>
  );
}

/* ---------- Avatar (initials) ---------- */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-600 ring-1 ring-inset ring-zinc-950/5", className)}>
      {initials || "?"}
    </span>
  );
}

/* ---------- Kbd ---------- */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-zinc-200 border-b-2 bg-white px-1 font-sans text-[11px] font-medium text-zinc-500">
      {children}
    </kbd>
  );
}

/* ---------- Toast (sonner-like) ---------- */
export type ToastMsg = { text: string; tone?: "ok" | "error" } | null;
export function Toast({ message }: { message: ToastMsg | string | null }) {
  const m = typeof message === "string" ? { text: message, tone: "ok" as const } : message;
  // The last message is held so the text does not vanish mid-fade when the
  // prop goes null — the opacity animates out, the words stay put.
  //
  // This is the supplied component's own approach, kept. Deriving it would
  // mean nulling the text the instant the toast starts to leave, and a ref
  // read during render trips react-hooks/refs instead. The cascading render
  // the rule warns about happens once per toast, which is the cost of the
  // fade.
  const [shown, setShown] = useState(m);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (m) setShown(m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m?.text, m?.tone]);
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "pointer-events-none fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-xl bg-white px-4 py-3 text-sm font-medium text-zinc-900 shadow-[0_8px_30px_rgb(15_23_42/0.12)] ring-1 ring-zinc-950/10 transition-all duration-200",
        m ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
      )}
    >
      {shown?.tone === "error" ? <AlertCircle className="size-4 text-red-600" /> : <CheckCircle2 className="size-4 text-blue-600" />}
      {shown?.text}
    </div>
  );
}

/** Small helper: one toast at a time, auto-hides. */
export function useToast() {
  const [msg, setMsg] = useState<ToastMsg>(null);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = (text: string, tone: "ok" | "error" = "ok") => {
    setMsg({ text, tone });
    if (t.current) clearTimeout(t.current);
    t.current = setTimeout(() => setMsg(null), 2800);
  };
  return { msg, say };
}

/* ---------- Empty state ---------- */
export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-3 grid size-10 place-items-center rounded-full bg-zinc-50 text-zinc-400 ring-1 ring-zinc-950/5 [&_svg]:size-5">{icon}</div>
      <div className="text-sm font-medium text-zinc-900">{title}</div>
      {children ? <div className="mt-1 text-sm text-zinc-500">{children}</div> : null}
    </div>
  );
}
