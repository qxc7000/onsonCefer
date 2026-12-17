"use client";

// The language on the client. The root layout reads the cookie on the server
// (getLang) and wraps the page in <LangProvider lang>. Components call useT().
import { createContext, useContext, type ReactNode } from "react";
import { DICTS, LANG_COOKIE, type Dict, type Lang } from "./dict";

const Ctx = createContext<Lang>("uz");

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
}

export function useLang(): Lang {
  return useContext(Ctx);
}

export function useT(): Dict {
  return DICTS[useContext(Ctx)];
}

/** Remember the choice for a year. The caller then reloads or refreshes. */
export function saveLang(lang: Lang) {
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
}
