import type { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/db/client";
import { DEFAULTS, parseSettings, validateSettings, type Settings } from "./settings-rules";

/**
 * The one settings row, read and written.
 *
 * Created on first read, so a fresh deployment has sensible numbers
 * without anybody remembering to run a seed. `id` is fixed rather than
 * generated: reading it is a lookup by a known key, and there is no way
 * to end up with two.
 *
 * Every rule about what a valid setting is lives in settings-rules.ts.
 */

const ROW_ID = "settings";

export * from "./settings-rules";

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
      closeBeforeMinutes: DEFAULTS.closeBeforeMinutes,
    },
  });
  return parseSettings(row);
}

/** Store what the owner typed, having checked all of it first. */
export async function saveSettings(input: Settings): Promise<Settings> {
  const clean = validateSettings(input);
  const row = await prisma.setting.upsert({
    where: { id: ROW_ID },
    update: {
      prices: clean.prices as Prisma.InputJsonValue,
      card: clean.card,
      cardHolder: clean.cardHolder,
      address: clean.address,
      closeBeforeMinutes: clean.closeBeforeMinutes,
      seatsPerTime: clean.seatsPerTime,
      week: clean.week as Prisma.InputJsonValue,
      closed: clean.closed as Prisma.InputJsonValue,
      botPicturesDone: clean.botPicturesDone,
    },
    create: {
      id: ROW_ID,
      prices: clean.prices as Prisma.InputJsonValue,
      card: clean.card,
      cardHolder: clean.cardHolder,
      address: clean.address,
      seatsPerTime: clean.seatsPerTime,
      week: clean.week as Prisma.InputJsonValue,
      closed: clean.closed as Prisma.InputJsonValue,
      botPicturesDone: clean.botPicturesDone,
    },
  });
  return parseSettings(row);
}
