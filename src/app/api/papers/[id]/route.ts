import { prisma } from "@/lib/db/client";
import { getPaperForEdit } from "@/lib/db/admin";
import { serialiseReadingPaper } from "@/lib/exam/serialise";
import { replacePaperText } from "@/lib/import/paper";
import { tokenOk, unauthorized } from "@/lib/import/auth";

export const dynamic = "force-dynamic";

const MAX_BYTES = 512 * 1024;

/**
 * One paper, written back out in the same format it goes in.
 *
 * Round-tripping matters: a caller can read what it produced, see how the
 * platform understood it, and send a corrected version. `?format=text`
 * returns the bare paper for piping straight back into PUT.
 */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/papers/[id]">,
): Promise<Response> {
  if (!tokenOk(request)) return unauthorized();

  const { id } = await params;
  const found = await getPaperForEdit(id);
  if (!found) {
    return Response.json({ ok: false, error: `No paper with id ${id}.` }, { status: 404 });
  }

  const text = serialiseReadingPaper(found.domain);

  if (new URL(request.url).searchParams.get("format") === "text") {
    return new Response(text, {
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  return Response.json({
    ok: true,
    id: found.row.id,
    slug: found.row.slug,
    title: found.row.title,
    exam: found.domain.exam,
    skill: found.domain.skill,
    published: found.row.published,
    parts: found.row.parts.length,
    problems: found.problems,
    text,
  });
}

/** Replaces a draft's content with new text. Published papers are refused. */
export async function PUT(
  request: Request,
  { params }: RouteContext<"/api/papers/[id]">,
): Promise<Response> {
  if (!tokenOk(request)) return unauthorized();

  const { id } = await params;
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
    return Response.json({ ok: false, error: "Body could not be read." }, { status: 400 });
  }

  if (text.trim() === "") {
    return Response.json({ ok: false, error: "Body was empty." }, { status: 400 });
  }
  if (Buffer.byteLength(text, "utf8") > MAX_BYTES) {
    return Response.json({ ok: false, error: "Too long." }, { status: 413 });
  }

  const result = await replacePaperText(id, text);
  if (result.ok) return Response.json(result);

  const status =
    result.stage === "missing" ? 404 : result.stage === "published" ? 409 : 422;
  return Response.json(result, { status });
}

/**
 * Removes a draft.
 *
 * Only a draft. Unpublishing is a decision for a person — a machine must not
 * be able to take a paper away from candidates who may be sitting it.
 */
export async function DELETE(
  request: Request,
  { params }: RouteContext<"/api/papers/[id]">,
): Promise<Response> {
  if (!tokenOk(request)) return unauthorized();

  const { id } = await params;
  const row = await prisma.paper.findUnique({
    where: { id },
    select: { published: true, slug: true },
  });
  if (!row) {
    return Response.json({ ok: false, error: `No paper with id ${id}.` }, { status: 404 });
  }
  if (row.published) {
    return Response.json(
      { ok: false, error: "This paper is live. Unpublish it in the admin panel first." },
      { status: 409 },
    );
  }

  await prisma.paper.delete({ where: { id } });
  return Response.json({ ok: true, deleted: id, slug: row.slug });
}
