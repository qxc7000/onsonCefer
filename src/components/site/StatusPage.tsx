// One layout for "you can't be here" pages: 404, error, forbidden.
// Matches the staff sign-in card: logo, title, one line, one or two buttons.
import type { ReactNode } from "react";
import { Logo } from "./chrome";

export function StatusPage({
  code,
  title,
  text,
  children,
}: {
  code?: string;
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-screen flex-1 place-items-center bg-zinc-50/70 px-6 py-14 text-zinc-900">
      <div className="w-full max-w-[400px] rounded-xl bg-white p-7 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-zinc-950/[0.08]">
        <Logo />
        {code ? <p className="mt-8 text-[13px] font-semibold tabular-nums text-blue-600">{code}</p> : <div className="mt-8" />}
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-zinc-950">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-500">{text}</p>
        <div className="mt-7 flex flex-wrap gap-2">{children}</div>
      </div>
    </main>
  );
}
