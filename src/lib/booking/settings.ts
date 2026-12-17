import type { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/db/client";
import { isDayKey, isTime, type Kind } from "./rules";

/**
 * Everything the owner sets: prices, the card, the address, the centre's
 * week. One row, created on first read so that a fresh deployment has
 * sensible numbers without anybody remembering to run a seed.
 *
 * The opening hours are the one thing seeded empty. A price can be
 * corrected; invented opening hours put students outside a locked door.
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
};

const ROW_ID = "settings";

export const DEFAULTS: Settings = {
  prices: { full: 80_000, listening: 20_000, reading: 20_000, writing: 50_000, speaking: 50_000 },
  card: "",
  cardHolder: "",
  address: "Tashkent, Chilonzor",
  seatsPerTime: 6,
  week: [[], [], [], [], [], [], []],
  closed: [],
};

const KINDS: Lowercase<Kind>[] = ["full", "listening", "reading", "writing", "speaking"];

/** Read a stored value back, falling back to the default for anything bent. */
function parse(row: { prices: unknown; week: unknown; closed: unknown; card: string; cardHolder: string; address: string; seatsPerTime: number }): Settings {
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
  };
}

/** The settings, creating the row the first time anybody asks. */
export async function getSettings(): Promise<Settings> {
  const row = await prisma.setting.upsert({
    where: { id: ROW_ID },
    update: {},
    create: {
      id: ROW_ID,
      prices: DEFAULTS.prices,
      address: DEFAULTS.address,
      seatsPerTime: DEFAULTS.seatsPerTime,
      week: DEFAULTS.week,
      closed: DEFAULTS.closed,
    },
  });
  return parse(row);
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

export class SettingsInvalid extends Error {}

/**
 * Store what the owner typed, having checked all of it here.
 *
 * The screen checks too, but the screen is not the authority: a settings
 * save is one POST away from anybody who is signed in as the owner, and a
 * price of zero or a bent time would be live for everyone.
 */
export async function saveSettings(input: Settings): Promise<Settings> {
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

  const row = await prisma.setting.upsert({
    where: { id: ROW_ID },
    update: {
      prices: prices as Prisma.InputJsonValue,
      card,
      cardHolder: (input.cardHolder ?? "").trim().slice(0, 120),
      address: (input.address ?? "").trim().slice(0, 200) || DEFAULTS.address,
      seatsPerTime: input.seatsPerTime,
      week: week as Prisma.InputJsonValue,
      closed: closed as Prisma.InputJsonValue,
    },
    create: {
      id: ROW_ID,
      prices: prices as Prisma.InputJsonValue,
      card,
      cardHolder: (input.cardHolder ?? "").trim(),
      address: (input.address ?? "").trim() || DEFAULTS.address,
      seatsPerTime: input.seatsPerTime,
      week: week as Prisma.InputJsonValue,
      closed: closed as Prisma.InputJsonValue,
    },
  });
  return parse(row);
}
