/**
 * The pure half of media handling — no filesystem, no node builtins — so the
 * parser and the admin forms can validate a file id in the browser.
 *
 * An id carries its own extension ("a1b2c3.mp3"), which is how a media type
 * is known without a second lookup.
 */

export const MEDIA_TYPES: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  wav: "audio/wav",
  webm: "audio/webm",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export const AUDIO_EXTENSIONS = ["mp3", "m4a", "ogg", "wav", "webm"];
export const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "webp"];

/** Lowercase name plus a known extension. Nothing else — no separators, so a
 *  crafted id cannot walk out of the media directory. */
const ID = /^[a-z0-9]{8,64}\.([a-z0-9]{3,4})$/;

export function isMediaId(id: string): boolean {
  const match = ID.exec(id);
  return match !== null && match[1] in MEDIA_TYPES;
}

export function mediaType(id: string): string | null {
  const match = ID.exec(id);
  if (!match) return null;
  return MEDIA_TYPES[match[1]] ?? null;
}

export function isAudioId(id: string): boolean {
  const type = mediaType(id);
  return type !== null && type.startsWith("audio/");
}

export function isImageId(id: string): boolean {
  const type = mediaType(id);
  return type !== null && type.startsWith("image/");
}

/** The extension we store a given media type under, or null if we do not. */
export function extensionFor(type: string): string | null {
  const found = Object.entries(MEDIA_TYPES).find(([, value]) => value === type);
  return found ? found[0] : null;
}

export function mediaUrl(id: string): string {
  return `/api/media/${id}`;
}

/**
 * Where a candidate's own work is served from.
 *
 * Writing photos and Speaking recordings go through `/api/work`, which
 * asks who is there and answers `private, no-store`. `/api/media` is for
 * the exam itself — paper audio, Speaking pictures — which is the same
 * for everybody and worth caching hard.
 */
export function workUrl(id: string): string {
  return `/api/work/${id}`;
}
