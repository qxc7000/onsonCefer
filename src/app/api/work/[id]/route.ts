import { isMediaId, mediaSize, mediaType, readMedia } from "@/lib/media";
import { findWork, mayOpenWork } from "@/lib/work-files";

/**
 * A candidate's own work: Writing photos and Speaking recordings.
 *
 * Unlike `/api/media`, this asks who is there, and answers `private,
 * no-store` so nothing between here and the browser keeps a copy. Every
 * refusal is a 404: the ids are random, and a 403 would tell somebody
 * holding a leaked link that they have a real one.
 *
 * Range requests are kept — a browser asks for byte ranges when playing
 * audio, and without a 206 the player cannot show a duration or resume.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const missing = new Response("Not found", { status: 404, headers: { "cache-control": "private, no-store" } });
  if (!isMediaId(id)) return missing;

  const work = await findWork(id);
  if (!work) return missing;
  if (!(await mayOpenWork(work))) return missing;

  const type = mediaType(id);
  const size = await mediaSize(id);
  if (type === null || size === null) return missing;

  const body = await readMedia(id);
  if (body === null) return missing;

  const common = {
    "content-type": type,
    "accept-ranges": "bytes",
    // Somebody's handwriting and somebody's voice. Nothing caches this.
    "cache-control": "private, no-store",
  };

  const range = request.headers.get("range");
  if (!range) {
    return new Response(new Uint8Array(body), {
      status: 200,
      headers: { ...common, "content-length": String(size) },
    });
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!match) return new Response("Bad range", { status: 416, headers: common });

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
