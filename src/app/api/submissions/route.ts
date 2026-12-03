import { publishedPaperId, saveSubmission, type SubmittedResponse } from "@/lib/db/submissions";
import { getPaper } from "@/lib/db/papers";
import { isExamId, isSkillId } from "@/lib/exam/spec";
import { countWords } from "@/lib/exam/words";
import { saveMedia } from "@/lib/media";

/**
 * Takes in a finished Writing or Speaking paper.
 *
 * A route handler rather than a server action because Speaking posts audio —
 * a three-minute recording is a few megabytes, well past what a server action
 * will accept.
 *
 * Reading and Listening do not come here: they are marked by counting right
 * answers, and nothing a candidate produces needs keeping.
 */

/** A spoken answer is two minutes at most, so 20 MB is generous. */
const MAX_AUDIO_BYTES = 20 * 1024 * 1024;
/** An essay is a few hundred words. 20,000 characters is far beyond that. */
const MAX_TEXT_CHARS = 20_000;

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Could not read the submission." }, { status: 400 });
  }

  const exam = String(form.get("exam") ?? "");
  const skill = String(form.get("skill") ?? "");
  const slug = String(form.get("slug") ?? "");

  if (!isExamId(exam) || !isSkillId(skill)) {
    return Response.json({ error: "Unknown exam or section." }, { status: 400 });
  }
  if (skill !== "writing" && skill !== "speaking") {
    return Response.json(
      { error: "Only Writing and Speaking are submitted — the others are marked in the browser." },
      { status: 400 },
    );
  }

  // Load the paper so the parts being answered are known to exist, and so a
  // request cannot invent part numbers.
  const paper = await getPaper(exam, skill, slug);
  const paperId = paper && (await publishedPaperId(exam, skill, slug));
  if (!paper || !paperId) {
    return Response.json({ error: "No such paper." }, { status: 404 });
  }

  const responses: SubmittedResponse[] = [];

  for (const part of paper.parts) {
    if (skill === "writing") {
      const value = form.get(`text-${part.part}`);
      const text = typeof value === "string" ? value : "";
      if (text.length > MAX_TEXT_CHARS) {
        return Response.json(
          { error: `Part ${part.part} is longer than this form accepts.` },
          { status: 413 },
        );
      }
      // Counted here rather than trusting the browser's figure, so the stored
      // count is the one the response is actually marked against.
      responses.push({
        partNumber: part.part,
        text,
        words: countWords(text),
      });
      continue;
    }

    const file = form.get(`audio-${part.part}`);
    if (!(file instanceof File) || file.size === 0) {
      // A part can be left unanswered — the real exam records silence too.
      responses.push({ partNumber: part.part });
      continue;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      return Response.json(
        { error: `The recording for Part ${part.part} is too large.` },
        { status: 413 },
      );
    }

    // Browsers hand back webm (Chrome, Firefox) or mp4 (Safari). The type
    // comes with its own parameters, e.g. 'audio/webm;codecs=opus'.
    const type = (file.type.split(";")[0] || "audio/webm").trim();
    let saved;
    try {
      saved = await saveMedia(new Uint8Array(await file.arrayBuffer()), type);
    } catch {
      return Response.json(
        { error: `Could not store the recording for Part ${part.part} (${type}).` },
        { status: 415 },
      );
    }

    const seconds = Number(form.get(`seconds-${part.part}`));
    responses.push({
      partNumber: part.part,
      audioId: saved.id,
      audioSeconds: Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : undefined,
    });
  }

  const id = await saveSubmission(paperId, responses);
  return Response.json({ id });
}
