import { tokenOk, unauthorized } from "@/lib/import/auth";
import { listAllPapers } from "@/lib/db/admin";

export const dynamic = "force-dynamic";

/**
 * Everything on the platform, so a caller can see what exists before adding
 * to it — which slugs are taken, which sections are still empty, and which
 * drafts are blocked by errors.
 *
 *   GET /api/papers
 *   GET /api/papers?exam=ielts-academic&skill=reading
 */
export async function GET(request: Request): Promise<Response> {
  if (!tokenOk(request)) return unauthorized();

  const query = new URL(request.url).searchParams;
  const exam = query.get("exam");
  const skill = query.get("skill");

  const papers = (await listAllPapers())
    .filter((p) => (exam ? p.exam === exam : true))
    .filter((p) => (skill ? p.skill === skill : true))
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      exam: p.exam,
      skill: p.skill,
      published: p.published,
      parts: p.parts,
      questions: p.questions,
      errors: p.problems.filter((x) => x.level === "error").length,
      warnings: p.problems.filter((x) => x.level === "warning").length,
      url: `/admin/papers/${p.id}`,
    }));

  return Response.json({ ok: true, count: papers.length, papers });
}
