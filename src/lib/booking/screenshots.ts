import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { mediaDir } from "@/lib/media";

/**
 * Payment screenshots.
 *
 * Kept apart from everything else on disk, in their own directory, and
 * deliberately not reachable through /api/media. That route is public and
 * caches for a year — right for a Listening recording, catastrophic for a
 * picture of somebody's banking app. A screenshot carries a name, a card
 * and an amount, and it belongs to the owner and nobody else.
 *
 * The separation is structural rather than a check that could be
 * forgotten: /api/media refuses any id containing a slash, so a file
 * under payments/ cannot be asked for there at all.
 */

const FOLDER = "payments";

/** Images only, and nothing enormous. */
export const MAX_BYTES = 10 * 1024 * 1024;
const TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

/**
 * The image type, read from the file itself.
 *
 * Telegram's file server answers `application/octet-stream` for photos,
 * so the header is no use: trusting it made the bot refuse every payment
 * screenshot a student sent, and tell the owner "failed to handle a
 * message" instead of telling the student anything.
 *
 * The three magic numbers are the three types we store. Anything else —
 * a PDF, a heic, a video — returns null and is refused properly.
 */
export function sniffImageType(bytes: Uint8Array): string | null {
  const is = (...signature: (number | null)[]) =>
    signature.every((b, i) => b === null || bytes[i] === b);

  if (is(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (is(0xff, 0xd8, 0xff)) return "image/jpeg";
  // "RIFF" .... "WEBP"
  if (is(0x52, 0x49, 0x46, 0x46) && is(...Array(8).fill(null), 0x57, 0x45, 0x42, 0x50)) {
    return "image/webp";
  }
  return null;
}

export function isAllowedType(type: string): boolean {
  return type.split(";")[0].trim().toLowerCase() in TYPES;
}

export function contentTypeOf(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase();
  const found = Object.entries(TYPES).find(([, e]) => e === ext);
  return found ? found[0] : "application/octet-stream";
}

/**
 * Every filesystem path in this module is built here.
 *
 * One place carrying the turbopackIgnore comment, as in lib/media: the
 * directory is data, not a build input, and without the comment Turbopack
 * gives up on the dynamic path and traces the whole project into the
 * build output.
 */
function at(...parts: string[]): string {
  return path.join(/*turbopackIgnore: true*/ mediaDir(), FOLDER, ...parts);
}

/** A stored name, or null when the path is not one of ours. */
function resolveSafely(name: string): string | null {
  // One flat directory of generated names. Anything with a separator or a
  // dot-dot in it did not come from here.
  if (!/^[a-f0-9]{32}\.(png|jpg|webp)$/.test(name)) return null;
  return at(name);
}

export type Saved = { name: string; bytes: number };

export async function saveScreenshot(data: Uint8Array, type: string): Promise<Saved> {
  const ext = TYPES[type.split(";")[0].trim().toLowerCase()];
  if (!ext) throw new Error("That file is not an image we can store.");
  if (data.byteLength > MAX_BYTES) throw new Error("That image is too big.");

  const name = `${randomUUID().replace(/-/g, "")}.${ext}`;
  await mkdir(/*turbopackIgnore: true*/ at(), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ at(name), data);
  return { name, bytes: data.byteLength };
}

export async function readScreenshot(name: string): Promise<Uint8Array | null> {
  const where = resolveSafely(name);
  if (!where) return null;
  try {
    return new Uint8Array(await readFile(/*turbopackIgnore: true*/ where));
  } catch {
    return null;
  }
}

/** Used when a new screenshot replaces an old one. */
export async function removeScreenshot(name: string): Promise<void> {
  const where = resolveSafely(name);
  if (!where) return;
  try {
    await unlink(/*turbopackIgnore: true*/ where);
  } catch {
    // Already gone, which is the state we wanted.
  }
}
