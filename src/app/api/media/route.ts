import { MEDIA_TYPES, listMedia, nameOf, rememberName, saveMedia } from "@/lib/media";
import { mediaType } from "@/lib/media-id";
import { tokenOk, unauthorized } from "@/lib/import/auth";

export const dynamic = "force-dynamic";

/** One Listening recording is at most ~15 MB; 64 leaves plenty of room. */
const MAX_BYTES = 64 * 1024 * 1024;

/**
 * Audio and images, for callers holding the import token.
 *
 * The panel's own uploader lives at /api/admin/media behind the session
 * cookie. This is the same job for a machine: without it a worker could
 * write a Listening paper's questions but never attach the recording, which
 * made Listening impossible to finish from outside.
 *
 * Two ways to send a file, because a worker has no FormData to hand:
 *
 *   POST /api/media          multipart form, field "file" (one or many)
 *   POST /api/media          raw bytes with Content-Type: audio/mpeg
 *                            and ?name=section-1.mp3
 */
export async function POST(request: Request): Promise<Response> {
  if (!tokenOk(request)) return unauthorized();

  const type = request.headers.get("content-type") ?? "";

  if (type.includes("multipart/form-data")) return fromForm(request);
  return fromRaw(request, type);
}

/** What is already on disk, so a caller can reuse a file instead of resending. */
export async function GET(request: Request): Promise<Response> {
  if (!tokenOk(request)) return unauthorized();
  const files = await listMedia();
  return Response.json({
    ok: true,
    count: files.length,
    files: await Promise.all(
      files.map(async (f) => ({
        id: f.id,
        name: await nameOf(f.id),
        bytes: f.bytes,
        kind: kindOf(f.id),
      })),
    ),
  });
}

const kindOf = (id: string) =>
  mediaType(id)?.startsWith("audio/") ? "audio" : "image";

const tooBig = (bytes: number) =>
  `${(bytes / 1024 / 1024).toFixed(0)} MB is over the ${MAX_BYTES / 1024 / 1024} MB limit.`;

const UNSUPPORTED =
  "Not a kind of file we serve — audio must be mp3, m4a, ogg, wav or webm; images png, jpg or webp.";

async function fromForm(request: Request): Promise<Response> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ ok: false, error: "Not a file upload." }, { status: 400 });
  }

  const files = form.getAll("file").filter((f): f is File => f instanceof File);
  if (files.length === 0) {
    return Response.json({ ok: false, error: "No file sent." }, { status: 400 });
  }

  const saved: { id: string; name: string; bytes: number; kind: string }[] = [];
  const failed: { name: string; reason: string }[] = [];

  for (const file of files) {
    if (file.size === 0) {
      failed.push({ name: file.name, reason: "The file is empty." });
      continue;
    }
    if (file.size > MAX_BYTES) {
      failed.push({ name: file.name, reason: tooBig(file.size) });
      continue;
    }
    // Senders mislabel or omit the type, so fall back to the extension.
    const type = typeOf(file.type, file.name);
    if (type === null) {
      failed.push({ name: file.name, reason: UNSUPPORTED });
      continue;
    }

    const result = await saveMedia(new Uint8Array(await file.arrayBuffer()), type);
    // Remember what it was called, so the panel shows a name not hex.
    await rememberName(result.id, file.name, result.bytes, type);
    saved.push({
      id: result.id,
      name: file.name,
      bytes: result.bytes,
      kind: kindOf(result.id),
    });
  }

  return Response.json({ ok: failed.length === 0, saved, failed }, {
    status: saved.length > 0 ? 201 : 400,
  });
}

async function fromRaw(request: Request, header: string): Promise<Response> {
  const name = new URL(request.url).searchParams.get("name") ?? "";
  const type = typeOf(header.split(";")[0].trim(), name);
  if (type === null) {
    return Response.json({ ok: false, error: UNSUPPORTED }, { status: 415 });
  }

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength === 0) {
    return Response.json({ ok: false, error: "Body was empty." }, { status: 400 });
  }
  if (bytes.byteLength > MAX_BYTES) {
    return Response.json({ ok: false, error: tooBig(bytes.byteLength) }, { status: 413 });
  }

  const result = await saveMedia(bytes, type);
  await rememberName(result.id, name || result.id, result.bytes, type);
  return Response.json(
    { ok: true, saved: [{ id: result.id, name, bytes: result.bytes, kind: kindOf(result.id) }], failed: [] },
    { status: 201 },
  );
}

/** The media type to store as, from the declared type or the filename. */
function typeOf(declared: string, name: string): string | null {
  if (declared && Object.values(MEDIA_TYPES).includes(declared)) return declared;
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  return MEDIA_TYPES[extension] ?? null;
}
