// The language on the server, from the cm_lang cookie.
import { cookies } from "next/headers";
import { DICTS, LANG_COOKIE, type Dict, type Lang } from "./dict";

/** null when the visitor hasn't chosen yet (the layout then shows LanguageGate). */
export async function chosenLang(): Promise<Lang | null> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return v === "uz" || v === "en" ? v : null;
}

/** The language to render in. Uzbek until they choose. */
export async function getLang(): Promise<Lang> {
  return (await chosenLang()) ?? "uz";
}

export async function getT(): Promise<Dict> {
  return DICTS[await getLang()];
}
