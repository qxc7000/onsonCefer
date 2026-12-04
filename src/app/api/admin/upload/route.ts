import { MEDIA_TYPES, rememberName, saveMedia } from "@/lib/media";

/**
 * One file, uploaded from inside the part that needs it.
 *
 * A route handler rather than a server action because a Listening recording
 * is 5-15 MB and server actions cap the body well below that. The admin
 * session is enforced by src/middleware.ts, which matches /api/admin/:path*.
 *
 * The name the file was uploaded under is kept, so the panel can show
 * "Test 2 Section 1.mp3" rather than a line of hex.
 */
const MAX_BYTES = 64 * 1024 * 1024;

export async function POST(request: Request): Promise<Response> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Not a file upload." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ error: "No file chosen." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return Response.json(
      {
        error: `${(file.size / 1024 / 1024).toFixed(0)} MB is over the ${MAX_BYTES / 1024 / 1024} MB limit.`,
      },
      { status: 413 },
    );
  }

  // Browsers mislabel or omit the type, so fall back to the extension.
  const declared = file.type;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const type =
    declared && Object.values(MEDIA_TYPES).includes(declared)
      ? declared
      : (MEDIA_TYPES[extension] ?? null);

  if (type === null) {
    return Response.json(
      {
        error:
          "Not a kind of file we serve — audio must be mp3, m4a, ogg, wav or webm; images png, jpg or webp.",
      },
      { status: 415 },
    );
  }

  const saved = await saveMedia(new Uint8Array(await file.arrayBuffer()), type);
  await rememberName(saved.id, file.name, saved.bytes, type);

  return Response.json({ id: saved.id, name: file.name, bytes: saved.bytes }, { status: 201 });
}
