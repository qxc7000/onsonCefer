import { isDayKey, isTime, type Kind } from "./rules";

/**
 * What the owner may set, and what counts as a sensible value.
 *
 * Kept apart from the module that reads and writes the row, so these can
 * be tested the way the rest of this project's logic is: no database. The
 * screen checks the same things, but the screen is not the authority — a
 * settings save is one POST away from anybody signed in as the owner, and
 * a price of zero would be live for everybody.
 */

export type Prices = Record<Lowercase<Kind>, number>;

export type Settings = {
  prices: Prices;
  card: string;
  cardHolder: string;
  address: string;
  seatsPerTime: number;
  /** Seven lists of "HH:MM", Monday first. */
  week: string[][];
  /** "YYYY-MM-DD" days the centre is shut. */
  closed: string[];
  /**
   * Booking closes this many minutes before a time (Z4).
   *
   * A seat sold a minute before the exam starts is a seat nobody can
   * reach. The desk's Walk-in ignores this: somebody standing there can
   * always be sat.
   */
  closeBeforeMinutes: number;
  /** The owner has done the two BotFather pictures. Checklist only. */
  botPicturesDone: boolean;
};

export const DEFAULTS: Settings = {
  prices: { full: 80_000, listening: 20_000, reading: 20_000, writing: 50_000, speaking: 50_000 },
  card: "",
  cardHolder: "",
  address: "Tashkent, Chilonzor",
  seatsPerTime: 6,
  // Seeded empty on purpose: the centre's hours are not ours to invent.
  week: [[], [], [], [], [], [], []],
  closed: [],
  closeBeforeMinutes: 60,
  botPicturesDone: false,
};

export const KINDS: Lowercase<Kind>[] = ["full", "listening", "reading", "writing", "speaking"];

export class SettingsInvalid extends Error {}

/** Read a stored row back, falling back to the default for anything bent. */
export function parseSettings(row: {
  prices: unknown;
  week: unknown;
  closed: unknown;
  card: string;
  cardHolder: string;
  address: string;
  seatsPerTime: number;
  closeBeforeMinutes?: number;
  botPicturesDone?: boolean;
}): Settings {
  const stored = (row.prices ?? {}) as Record<string, unknown>;
  const prices = { ...DEFAULTS.prices };
  for (const k of KINDS) {
    const v = stored[k];
    if (typeof v === "number" && Number.isInteger(v) && v > 0) prices[k] = v;
  }

  const week: string[][] = [[], [], [], [], [], [], []];
  if (Array.isArray(row.week)) {
    for (let d = 0; d < 7; d++) {
      const day = row.week[d];
      if (Array.isArray(day)) {
        week[d] = [...new Set(day.filter((t): t is string => typeof t === "string" && isTime(t)))].sort();
      }
    }
  }

  const closed = Array.isArray(row.closed)
    ? [...new Set(row.closed.filter((d): d is string => typeof d === "string" && isDayKey(d)))].sort()
    : [];

  return {
    prices,
    card: row.card,
    cardHolder: row.cardHolder,
    address: row.address,
    seatsPerTime: row.seatsPerTime,
    week,
    closed,
    closeBeforeMinutes:
      typeof row.closeBeforeMinutes === "number" && row.closeBeforeMinutes >= 0
        ? row.closeBeforeMinutes
        : DEFAULTS.closeBeforeMinutes,
    botPicturesDone: row.botPicturesDone === true,
  };
}

/** Everything the owner typed, checked. Throws on the first thing wrong. */
export function validateSettings(input: Settings): Settings {
  const prices = { ...DEFAULTS.prices };
  for (const k of KINDS) {
    const v = input.prices?.[k];
    if (typeof v !== "number" || !Number.isInteger(v) || v <= 0) {
      throw new SettingsInvalid(`The ${k} price must be a whole number above zero.`);
    }
    prices[k] = v;
  }

  const card = (input.card ?? "").replace(/\s/g, "");
  if (card !== "" && !/^\d{16}$/.test(card)) {
    throw new SettingsInvalid("The card number must be 16 digits.");
  }
  if (!Number.isInteger(input.seatsPerTime) || input.seatsPerTime < 1 || input.seatsPerTime > 50) {
    throw new SettingsInvalid("Seats must be between 1 and 50.");
  }
  const closeBeforeMinutes = input.closeBeforeMinutes ?? DEFAULTS.closeBeforeMinutes;
  if (!Number.isInteger(closeBeforeMinutes) || closeBeforeMinutes < 0 || closeBeforeMinutes > 24 * 60) {
    throw new SettingsInvalid("Booking must close between 0 minutes and 24 hours before a time.");
  }

  const week: string[][] = [[], [], [], [], [], [], []];
  for (let d = 0; d < 7; d++) {
    for (const t of input.week?.[d] ?? []) {
      if (!isTime(t)) throw new SettingsInvalid(`"${t}" is not a time. Use HH:MM.`);
      if (!week[d].includes(t)) week[d].push(t);
    }
    week[d].sort();
  }

  const closed: string[] = [];
  for (const d of input.closed ?? []) {
    if (!isDayKey(d)) throw new SettingsInvalid(`"${d}" is not a date. Use YYYY-MM-DD.`);
    if (!closed.includes(d)) closed.push(d);
  }
  closed.sort();

  return {
    prices,
    card,
    cardHolder: (input.cardHolder ?? "").trim().slice(0, 120),
    address: (input.address ?? "").trim().slice(0, 200) || DEFAULTS.address,
    seatsPerTime: input.seatsPerTime,
    week,
    closed,
    closeBeforeMinutes,
    botPicturesDone: input.botPicturesDone === true,
  };
}

/** What a kind costs today. Snapshotted onto a booking when it is made. */
export function priceOf(settings: Settings, kind: Kind): number {
  return settings.prices[kind.toLowerCase() as Lowercase<Kind>];
}

/** True once the owner has filled in a card people can actually pay into. */
export function paymentsOpen(settings: Settings): boolean {
  return /^\d{16}$/.test(settings.card.replace(/\s/g, "")) && settings.cardHolder.trim().length > 0;
}

/** What the owner is asked to fix, in the admin banner. Empty when all set. */
export function missingSetup(settings: Settings): string[] {
  const todo: string[] = [];
  if (!/^\d{16}$/.test(settings.card.replace(/\s/g, ""))) todo.push("card number");
  if (!settings.cardHolder.trim()) todo.push("name on the card");
  if (settings.week.every((d) => d.length === 0)) todo.push("centre times");
  return todo;
}
