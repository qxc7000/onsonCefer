import { MEDIA_TYPES, saveMedia } from "@/lib/media";

/**
 * Uploads audio and images for the panel. A route handler rather than a
 * server action because a Listening recording is 5-15 MB and server actions
 * cap the request body well below that.
 *
 * The admin session is enforced in src/middleware.ts, which matches
 * /api/admin/:path* — so an unauthenticated request never arrives here.
 */

/** One Listening recording is at most ~15 MB; 64 leaves plenty of room. */
const MAX_BYTES = 64 * 1024 * 1024;

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Not a file upload." }, { status: 400 });
  }

  const files = form.getAll("file").filter((f): f is File => f instanceof File);
  if (files.length === 0) {
    return Response.json({ error: "No file chosen." }, { status: 400 });
  }

  const saved: { id: string; name: string; bytes: number }[] = [];
  const failed: { name: string; reason: string }[] = [];

  for (const file of files) {
    if (file.size === 0) {
      failed.push({ name: file.name, reason: "The file is empty." });
      continue;
    }
    if (file.size > MAX_BYTES) {
      failed.push({
        name: file.name,
        reason: `${(file.size / 1024 / 1024).toFixed(0)} MB is over the ${MAX_BYTES / 1024 / 1024} MB limit.`,
      });
      continue;
    }
    // Browsers can mislabel or omit the type, so fall back to the extension.
    const type = typeFor(file);
    if (type === null) {
      failed.push({
        name: file.name,
        reason: "Not a kind of file we serve — audio must be mp3, m4a, ogg, wav or webm; images png, jpg or webp.",
      });
      continue;
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await saveMedia(bytes, type);
    saved.push({ id: result.id, name: file.name, bytes: result.bytes });
  }

  return Response.json({ saved, failed });
}

/** The media type we will store this file as, or null if we will not. */
function typeFor(file: File): string | null {
  if (file.type && Object.values(MEDIA_TYPES).includes(file.type)) {
    return file.type;
  }
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return MEDIA_TYPES[extension] ?? null;
}
