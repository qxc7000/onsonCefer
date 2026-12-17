"use client";

// LanguageGate: the first thing a new visitor sees, once. Two big buttons.
// It's a solid white page (not a see-through layer), and both buttons always
// close it, so it can never leave the site stuck behind it.
// LanguageSwitch: "UZ | EN" in the header, to change it later.
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { cx } from "@/components/ui/button-styles";
import { LANGS, type Lang } from "@/lib/i18n/dict";
import { saveLang, useLang } from "@/lib/i18n/client";
import { rememberLang } from "@/app/account-actions";

export function LanguageGate({ show }: { show: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(show);
  // The staff panel is English only and never reads the dictionary, so
  // asking the owner to choose a student language on his way into it is a
  // question with no purpose. Students meet the gate everywhere else.
  const staff = path.startsWith("/admin") || path.startsWith("/forbidden");
  if (!open || staff) return null;
  const pick = (l: Lang) => {
    saveLang(l);
    // Not awaited: the page should move the moment they tap. If they are
    // logged in this follows them to the bot; if not, it does nothing.
    void rememberLang(l).catch(() => {});
    setOpen(false);
    router.refresh();
  };
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="lang-title" className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-white p-6">
      <div className="w-full max-w-sm text-center">
        <div className="mx-auto mb-6 grid size-12 place-items-center rounded-xl bg-zinc-950 text-[15px] font-bold text-white">CM</div>
        <h1 id="lang-title" className="text-[22px] font-semibold tracking-[-0.02em] text-zinc-950">
          Tilni tanlang
          <span className="block text-zinc-400">Choose your language</span>
        </h1>
        <div className="mt-8 grid gap-3">
          {LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => pick(l.code)}
              className="flex h-16 items-center gap-4 rounded-xl bg-white px-5 text-left text-[17px] font-semibold text-zinc-950 shadow-[0_1px_2px_rgb(15_23_42/0.05)] ring-1 ring-zinc-950/10 transition hover:ring-blue-600/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <span className="text-[26px] leading-none">{l.flag}</span>
              {l.label}
            </button>
          ))}
        </div>
        <p className="mt-6 text-[13px] text-zinc-500">
          Keyin sahifa tepasida oʻzgartirish mumkin.
          <br />
          You can change it later at the top of the page.
        </p>
      </div>
    </div>
  );
}

export function LanguageSwitch({ className }: { className?: string }) {
  const router = useRouter();
  const lang = useLang();
  return (
    <div role="group" aria-label="Language" className={cx("inline-flex rounded-lg bg-zinc-100 p-0.5 ring-1 ring-inset ring-zinc-950/5", className)}>
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          aria-pressed={lang === l.code}
          onClick={() => {
            if (lang === l.code) return;
            saveLang(l.code);
            void rememberLang(l.code).catch(() => {});
            router.refresh();
          }}
          className={cx(
            "h-7 rounded-md px-2 text-[12px] font-semibold uppercase tracking-wide transition-colors",
            lang === l.code ? "bg-white text-zinc-950 shadow-[0_1px_2px_rgb(15_23_42/0.08)] ring-1 ring-zinc-950/5" : "text-zinc-500 hover:text-zinc-900",
          )}
        >
          {l.code}
        </button>
      ))}
    </div>
  );
}
