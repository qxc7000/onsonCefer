// Dates in Tashkent time, named in Uzbek or English. Written by hand because
// browsers' built-in Uzbek date names are missing or wrong on many devices.
import type { Lang } from "./dict";

const TZ = "Asia/Tashkent";
const NAMES = {
  en: {
    wd: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    wdShort: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    mo: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    moShort: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  },
  uz: {
    wd: ["dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba", "yakshanba"],
    wdShort: ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"],
    mo: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"],
    moShort: ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"],
  },
};
const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** The parts of a moment as a clock in Tashkent shows it. wd: 0 = Monday. */
export function tashkent(iso: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TZ,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return { y: +p.year, m: +p.month - 1, d: +p.day, wd: WD.indexOf(p.weekday), time: `${p.hour}:${p.minute}` };
}

/** "2026-12-19", for grouping times by day. */
export function dayKey(iso: string) {
  const t = tashkent(iso);
  return `${t.y}-${String(t.m + 1).padStart(2, "0")}-${String(t.d).padStart(2, "0")}`;
}

export function dayChip(iso: string, lang: Lang) {
  const t = tashkent(iso);
  const n = NAMES[lang];
  return { weekday: n.wdShort[t.wd], day: t.d, month: n.moShort[t.m] };
}

/** "Fri 19 Dec, 14:00" · "19-dek (juma), 14:00" */
export function shortWhen(iso: string, lang: Lang) {
  const t = tashkent(iso);
  const n = NAMES[lang];
  return lang === "uz" ? `${t.d}-${n.moShort[t.m]} (${n.wd[t.wd]}), ${t.time}` : `${n.wdShort[t.wd]} ${t.d} ${n.moShort[t.m]}, ${t.time}`;
}

/** "Friday 19 December, 14:00" · "19-dekabr, juma, 14:00" */
export function longWhen(iso: string, lang: Lang) {
  const t = tashkent(iso);
  const n = NAMES[lang];
  return lang === "uz" ? `${t.d}-${n.mo[t.m]}, ${n.wd[t.wd]}, ${t.time}` : `${n.wd[t.wd]} ${t.d} ${n.mo[t.m]}, ${t.time}`;
}

/**
 * A date with no time: "12 December 2026" · "12-dekabr 2026".
 *
 * For the places a day is the whole answer — "since", and the date a
 * sitting was taken. `Date` as well as a string, because these come
 * straight off a Prisma row.
 */
export function fullDate(at: string | Date, lang: Lang) {
  const t = tashkent(typeof at === "string" ? at : at.toISOString());
  const n = NAMES[lang];
  return lang === "uz" ? `${t.d}-${n.mo[t.m]} ${t.y}` : `${t.d} ${n.mo[t.m]} ${t.y}`;
}

export function timeOf(iso: string) {
  return tashkent(iso).time;
}

/**
 * "26 Dec" / "26-dek" — a day where the year is obvious.
 *
 * The admin screens built this with `toLocaleDateString("en-GB")`, which
 * follows the browser's or the server's time zone: on a UTC server a
 * sitting at 01:00 Tashkent showed as the day before.
 */
export function shortDate(at: string | Date, lang: Lang = "en") {
  const t = tashkent(typeof at === "string" ? at : at.toISOString());
  const n = NAMES[lang];
  return lang === "uz" ? `${t.d}-${n.moShort[t.m]}` : `${t.d} ${n.moShort[t.m]}`;
}

/** "2026-12-26" in Tashkent, for a Date as well as an iso string. */
export function dayKeyOf(at: string | Date) {
  return dayKey(typeof at === "string" ? at : at.toISOString());
}
