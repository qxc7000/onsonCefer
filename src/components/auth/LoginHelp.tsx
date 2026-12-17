"use client";

// Three small pictures under the login card on /login: what the student will
// see on their phone. Drawn with plain elements, so they match the site and
// switch language with it.
import type { ReactNode } from "react";
import { Camera } from "lucide-react";
import { useT } from "@/lib/i18n/client";

function Phone({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto h-[132px] w-[86px] rounded-[18px] bg-zinc-950 p-[5px] shadow-[0_6px_18px_rgb(15_23_42/0.18)]">
      <div className="relative flex h-full flex-col overflow-hidden rounded-[13px] bg-white">{children}</div>
    </div>
  );
}

function TgBar() {
  return (
    <div className="flex items-center gap-1 bg-zinc-50 px-1.5 py-1 ring-1 ring-zinc-950/[0.06]">
      <span className="grid size-3.5 place-items-center rounded-full bg-blue-600 text-[5px] font-bold text-white">CM</span>
      <span className="h-1 w-8 rounded bg-zinc-300" />
    </div>
  );
}

export function LoginHelp() {
  const t = useT();
  const steps: { text: string; pic: ReactNode }[] = [
    {
      text: t.login.step1,
      pic: (
        <Phone>
          <div className="grid flex-1 place-items-center bg-zinc-800">
            <div className="relative size-12">
              {["left-0 top-0 border-l-2 border-t-2", "right-0 top-0 border-r-2 border-t-2", "bottom-0 left-0 border-b-2 border-l-2", "bottom-0 right-0 border-b-2 border-r-2"].map(
                (c) => (
                  <span key={c} className={`absolute size-3 rounded-[2px] border-white ${c}`} />
                ),
              )}
              <div className="absolute inset-2 grid grid-cols-3 gap-[2px]">
                {Array.from({ length: 9 }, (_, i) => (
                  <span key={i} className={i % 2 ? "bg-white/30" : "bg-white"} />
                ))}
              </div>
            </div>
          </div>
          <div className="grid place-items-center bg-zinc-900 py-1.5">
            <Camera className="size-3 text-white" />
          </div>
        </Phone>
      ),
    },
    {
      text: t.login.step2,
      pic: (
        <Phone>
          <TgBar />
          <div className="flex-1 bg-[#dfe8ef]" />
          <div className="bg-white p-1.5">
            <div className="rounded-md bg-blue-600 py-1 text-center text-[8px] font-semibold uppercase tracking-wide text-white ring-2 ring-blue-300">Start</div>
          </div>
        </Phone>
      ),
    },
    {
      text: t.login.step3,
      pic: (
        <Phone>
          <TgBar />
          <div className="flex flex-1 flex-col justify-end gap-1 bg-[#dfe8ef] p-1.5">
            <div className="rounded-md rounded-bl-none bg-white p-1">
              <span className="block h-1 w-10 rounded bg-zinc-300" />
              <span className="mt-0.5 block h-1 w-7 rounded bg-zinc-300" />
            </div>
            <div className="rounded-md bg-blue-600 py-1 text-center text-[7px] font-semibold text-white ring-2 ring-blue-300">✓</div>
            <div className="rounded-md bg-white/70 py-1 text-center text-[7px] text-zinc-500">✕</div>
          </div>
        </Phone>
      ),
    },
  ];
  return (
    <ol className="mx-auto mt-8 grid max-w-xl grid-cols-3 gap-3 sm:gap-6">
      {steps.map((s, i) => (
        <li key={i} className="text-center">
          {s.pic}
          <p className="mt-3 text-[13px] leading-snug text-zinc-600">
            <b className="mr-1 font-semibold text-zinc-950">{i + 1}.</b>
            {s.text}
          </p>
        </li>
      ))}
    </ol>
  );
}
