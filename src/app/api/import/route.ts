import { importPaperText } from "@/lib/import/paper";
import { tokenOk, unauthorized } from "@/lib/import/auth";

export const dynamic = "force-dynamic";

/** Generous, because a full Reading paper is a lot of text. */
const MAX_BYTES = 512 * 1024;

/**
 * Put a paper in from outside.
 *
 * The whole point of this endpoint is that the website knows nothing about
 * AI. Something elsewhere — a worker on a laptop, an agent, a person with
 * curl — reads a scan and posts the finished paper here. The site's job is
 * only to hold it to the same standard as a typed one and keep it a draft.
 *
 *   POST /api/import
 *   Authorization: Bearer <IMPORT_TOKEN>
 *   Content-Type: text/plain      (or application/json with {"text": "..."})
 *
 * See docs/import-api.md for the paper format.
 */
export async function POST(request: Request): Promise<Response> {
  if (!tokenOk(request)) return unauthorized();

  const type = request.headers.get("content-type") ?? "";
  let text: string;

  try {
    if (type.includes("application/json")) {
      const body = (await request.json()) as { text?: unknown };
      if (typeof body.text !== "string") {
        return Response.json(
          { ok: false, error: 'Send {"text": "..."} or post the text directly.' },
          { status: 400 },
        );
      }
      text = body.text;
    } else {
      text = await request.text();
    }
  } catch {
    return Response.json(
      { ok: false, error: "Body could not be read." },
      { status: 400 },
    );
  }

  if (text.trim() === "") {
    return Response.json({ ok: false, error: "Body was empty." }, { status: 400 });
  }
  if (Buffer.byteLength(text, "utf8") > MAX_BYTES) {
    return Response.json(
      { ok: false, error: `Longer than ${MAX_BYTES / 1024} KB.` },
      { status: 413 },
    );
  }

  const result = await importPaperText(text);

  // 422, not 400: the request was well formed, the paper was not good enough.
  // The problems list is the useful part — it tells the caller what to fix.
  return Response.json(result, { status: result.ok ? 201 : 422 });
}

/** So a worker can check the token and the URL before sending a whole paper. */
export async function GET(request: Request): Promise<Response> {
  if (!tokenOk(request)) return unauthorized();
  return Response.json({ ok: true, ready: true, accepts: "text/plain" });
}
