// The one set of button styles for the whole product: admin panel, centre,
// exam and public site. No "use client" here on purpose, so server pages
// (the landing page, FAQ, 404) can style a <Link> or <a> as a button too.
// `Button` in admin/ui.tsx and the exam's submit/back buttons read from this.

export type BtnVariant = "primary" | "outline" | "ghost" | "danger" | "secondary";
export type BtnSize = "md" | "sm" | "lg" | "xl" | "icon" | "icon-sm";

export const btnBase =
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-[background-color,box-shadow,color,transform] duration-150 " +
  "outline-none focus-visible:ring-[3px] focus-visible:ring-blue-500/40 active:translate-y-px " +
  "disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0";

export const btnVariant: Record<BtnVariant, string> = {
  primary:
    "bg-blue-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(15_23_42/0.18)] ring-1 ring-blue-700/60 hover:bg-blue-600/90",
  secondary: "bg-zinc-100 text-zinc-900 hover:bg-zinc-200/80",
  outline:
    "bg-white text-zinc-900 shadow-[0_1px_2px_rgb(15_23_42/0.05)] ring-1 ring-zinc-950/10 hover:bg-zinc-50 hover:ring-zinc-950/15",
  ghost: "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
  danger: "text-red-600 hover:bg-red-50",
};

export const btnSize: Record<BtnSize, string> = {
  sm: "h-8 px-3 text-[13px] [&_svg]:size-3.5",
  md: "h-9 px-3.5 text-sm [&_svg]:size-4",
  lg: "h-10 px-4 text-sm [&_svg]:size-4",
  // Public site only: the main call to action.
  xl: "h-11 px-5 text-[15px] [&_svg]:size-4",
  icon: "size-9 text-zinc-500 hover:text-zinc-900 [&_svg]:size-4",
  "icon-sm": "size-8 text-zinc-500 hover:text-zinc-900 [&_svg]:size-4",
};

export function cx(...c: Array<string | false | null | undefined>) {
  return c.filter(Boolean).join(" ");
}

/** Class string for anything that should look like a button (a, Link, button). */
export function buttonClass(variant: BtnVariant = "outline", size: BtnSize = "md", extra?: string) {
  return cx(btnBase, btnVariant[variant], btnSize[size], extra);
}
