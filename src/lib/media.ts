import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { extensionFor, isMediaId, mediaType } from "./media-id";

export * from "./media-id";

/**
 * Audio and images live on disk, not in Postgres. One Listening section is
 * 5–15 MB and a whole paper is around 45 MB; that has no business being a
 * database blob. The database stores only the file id.
 *
 * An id carries its own extension — "a1b2c3.mp3" — so the media type can be
 * derived without a second lookup. Ids are validated against a strict pattern
 * before touching the filesystem, so a crafted id cannot escape the directory.
 */

/*
 * The paths below are computed at runtime from MEDIA_DIR, so Turbopack's
 * static analysis cannot see where they point. Left alone it gives up and
 * traces the entire project into the build output. The `turbopackIgnore`
 * comments tell it not to try — the directory is data, not a build input.
 */

/** Where files are kept. Outside the repo, so nothing is ever committed. */
export function mediaDir(): string {
  return process.env.MEDIA_DIR ?? path.join(process.cwd(), "media");
}

/**
 * Joins a name onto the media directory. Every filesystem path in this module
 * is built here, so there is one place carrying the `turbopackIgnore` comment
 * rather than one per call.
 */
function inMediaDir(name: string): string {
  return path.join(/*turbopackIgnore: true*/ mediaDir(), name);
}

function resolveSafely(id: string): string {
  if (!isMediaId(id)) throw new Error(`Not a valid media id: ${id}`);
  // Belt and braces: the id pattern already forbids separators, but confirm
  // the resolved path really sits inside the directory.
  const resolved = path.resolve(/*turbopackIgnore: true*/ inMediaDir(id));
  const root = path.resolve(/*turbopackIgnore: true*/ mediaDir());
  if (!resolved.startsWith(root + path.sep)) {
    throw new Error("Media id escapes the media directory");
  }
  return resolved;
}

export type SavedMedia = { id: string; bytes: number; sha256: string };

/**
 * Remembers what an uploaded file was called.
 *
 * The bytes live on disk under a random name so two uploads cannot collide.
 * That makes every file unreadable to a person, which is why the panel used
 * to show a wall of hex. The name is kept separately rather than in the
 * filename so the id stays a fixed, safe shape.
 */
export async function rememberName(
  id: string,
  name: string,
  bytes: number,
  type: string,
): Promise<void> {
  const { prisma } = await import("@/lib/db/client");
  await prisma.mediaName.upsert({
    where: { id },
    create: { id, name, bytes, type },
    update: { name },
  });
}

/** What a stored file was called, or the id itself if nothing was recorded. */
export async function nameOf(id: string): Promise<string> {
  const { prisma } = await import("@/lib/db/client");
  const row = await prisma.mediaName.findUnique({ where: { id }, select: { name: true } });
  return row?.name ?? id;
}

/**
 * Writes a file and returns its id.
 *
 * `id` lets a caller choose the name instead of taking a random one. Uploads
 * never do — two uploads of the same file should not collide — but generated
 * audio does, so that re-running the generator replaces its own files rather
 * than leaving a pile of orphans behind.
 */
export async function saveMedia(
  data: Uint8Array,
  type: string,
  options: { id?: string } = {},
): Promise<SavedMedia> {
  const extension = extensionFor(type);
  if (!extension) throw new Error(`Unsupported media type: ${type}`);

  if (options.id !== undefined && !isMediaId(options.id)) {
    throw new Error(`Not a usable media id: ${options.id}`);
  }
  const id =
    options.id ?? `${randomUUID().replace(/-/g, "")}.${extension}`;
  await mkdir(/*turbopackIgnore: true*/ mediaDir(), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ inMediaDir(id), data);

  return {
    id,
    bytes: data.byteLength,
    sha256: createHash("sha256").update(data).digest("hex"),
  };
}

export async function mediaSize(id: string): Promise<number | null> {
  try {
    return (await stat(/*turbopackIgnore: true*/ resolveSafely(id))).size;
  } catch {
    return null;
  }
}

export async function readMedia(id: string): Promise<Buffer | null> {
  try {
    return await readFile(/*turbopackIgnore: true*/ resolveSafely(id));
  } catch {
    return null;
  }
}

export type MediaFile = {
  id: string;
  type: string;
  bytes: number;
  uploadedAt: Date;
};

/** Everything in the media directory, newest first. */
export async function listMedia(): Promise<MediaFile[]> {
  let names: string[];
  try {
    names = await readdir(/*turbopackIgnore: true*/ mediaDir());
  } catch {
    // Nothing uploaded yet, so the directory does not exist. Not an error.
    return [];
  }

  const files: MediaFile[] = [];
  for (const name of names) {
    const type = mediaType(name);
    if (type === null) continue;
    try {
      const info = await stat(/*turbopackIgnore: true*/ inMediaDir(name));
      files.push({ id: name, type, bytes: info.size, uploadedAt: info.mtime });
    } catch {
      // Removed between listing and stat. Skip it.
    }
  }

  return files.sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
}

/** Removes a file. Returns false if it was not there to begin with. */
export async function deleteMedia(id: string): Promise<boolean> {
  try {
    await unlink(/*turbopackIgnore: true*/ resolveSafely(id));
    return true;
  } catch {
    return false;
  }
}
