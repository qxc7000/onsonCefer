import { readMedia, isMediaId, mediaSize, mediaType } from "@/lib/media";

/**
 * Serves a stored audio file or image.
 *
 * Range requests matter here: a browser asks for byte ranges when playing
 * audio, and without a 206 response the <audio> element cannot show a
 * duration or resume reliably on some platforms.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isMediaId(id)) return new Response("Not found", { status: 404 });

  const type = mediaType(id);
  const size = await mediaSize(id);
  if (type === null || size === null) {
    return new Response("Not found", { status: 404 });
  }

  const body = await readMedia(id);
  if (body === null) return new Response("Not found", { status: 404 });

  const range = request.headers.get("range");
  const common = {
    "content-type": type,
    "accept-ranges": "bytes",
    // Files are immutable — a new upload gets a new id — so cache hard.
    "cache-control": "public, max-age=31536000, immutable",
  };

  if (!range) {
    return new Response(new Uint8Array(body), {
      status: 200,
      headers: { ...common, "content-length": String(size) },
    });
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!match) {
    return new Response("Bad range", { status: 416, headers: common });
  }

  const start = match[1] === "" ? 0 : Number(match[1]);
  const end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= size) {
    return new Response("Range not satisfiable", {
      status: 416,
      headers: { ...common, "content-range": `bytes */${size}` },
    });
  }

  return new Response(new Uint8Array(body.subarray(start, end + 1)), {
    status: 206,
    headers: {
      ...common,
      "content-length": String(end - start + 1),
      "content-range": `bytes ${start}-${end}/${size}`,
    },
  });
}
