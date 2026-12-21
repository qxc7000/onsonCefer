import { LETTERS, type ReadingPaper, type ReadingPart } from "./types";

/**
 * Writes a paper back out in the paper format that `parse.ts` reads, so an
 * existing paper can be exported, edited as plain text, and re-imported.
 */
export function serialiseReadingPaper(paper: ReadingPaper): string {
  const out: string[] = [
    `TITLE ${paper.title}`,
    ...(paper.mockName ? [`MOCK ${paper.mockName}`] : []),
    `SLUG ${paper.slug}`,
    `EXAM ${paper.exam}`,
    `SKILL ${paper.skill}`,
    `SUMMARY ${paper.summary}`,
    `MINUTES ${Math.round(paper.seconds / 60)}`,
  ];

  for (const part of paper.parts) out.push("", ...serialisePart(part));

  return out.join("\n") + "\n";
}

function serialisePart(part: ReadingPart): string[] {
  const out: string[] = [`=== PART ${part.part}`];

  if (part.instruction) out.push(`INSTRUCTION ${part.instruction}`);
  if (part.passage.title) out.push(`TITLE ${part.passage.title}`);
  if (part.passage.intro) out.push(`INTRO ${part.passage.intro}`);
  if (part.layout === "texts") out.push("LAYOUT texts");
  if (part.optionsTitle) out.push(`OPTIONS-TITLE ${part.optionsTitle}`);

  if (part.audio) {
    out.push(`AUDIO ${part.audio.id}`);
    if (part.audio.seconds !== undefined) out.push(`SECONDS ${part.audio.seconds}`);
  }
  if (part.writing) {
    out.push(`WORDS ${part.writing.wordTarget}`);
    if (part.writing.imageId) out.push(`IMAGE ${part.writing.imageId}`);
  }
  if (part.speaking) {
    out.push(`PREP ${part.speaking.prepSeconds}`);
    out.push(`SPEAK ${part.speaking.speakSeconds}`);
    const pictures = part.speaking.imageIds;
    if (pictures && pictures.length > 0) out.push(`IMAGES ${pictures.join(" ")}`);
    const argument = part.speaking.argument;
    if (argument) {
      for (const point of argument.for) out.push(`FOR ${point}`);
      for (const point of argument.against) out.push(`AGAINST ${point}`);
    }
  }

  if (part.options && part.options.length > 0) {
    out.push("OPTIONS");
    for (const option of part.options) out.push(`${option.letter} ${option.text}`);
  }

  for (const paragraph of part.passage.paragraphs) {
    out.push("");
    out.push(paragraph.label ? `${paragraph.label} | ${paragraph.text}` : paragraph.text);
  }

  // Last of the part's own text, so its blank lines cannot be mistaken for
  // the end of a passage. The parser reads everything after it verbatim.
  if (part.script) {
    out.push("", "SCRIPT");
    for (const line of part.script.split("\n")) out.push(line);
  }

  const hasQuestions = part.groups.some((g) => g.questions.length > 0);
  if (!hasQuestions) return out;

  out.push("", "QUESTIONS");

  part.groups.forEach((group, index) => {
    // An empty first instruction needs no GROUP line; later groups always do,
    // so the parser keeps them separate.
    if (group.instruction !== "" || index > 0) {
      if (index > 0) out.push("");
      out.push(`GROUP ${group.instruction}`);
    }

    /*
     * MAXWORDS applies to the gaps that follow it, so it is written whenever
     * the limit changes rather than once per group. Writing it once only
     * worked while every gap in a group shared one limit; where they did not
     * the limits were dropped, and a word limit is a marking rule — a dropped
     * one marks an over-long answer right.
     *
     * MAXWORDS 0 means "no limit from here", which is how a limited gap can
     * be followed by an unlimited one inside the same group.
     */
    let limit: number | undefined;

    for (const question of group.questions) {
      out.push("");

      if (question.kind === "gap" && question.maxWords !== limit) {
        limit = question.maxWords;
        out.push(`MAXWORDS ${limit ?? 0}`);
      }

      switch (question.kind) {
        case "choice":
          out.push(`${question.number} CHOICE ${question.prompt}`);
          question.options.forEach((option, i) =>
            out.push(`${i === question.answer ? "*" : "-"} ${option}`),
          );
          break;
        case "trueFalse":
          out.push(
            `${question.number} ${question.variant === "views" ? "YN" : "TF"} ${question.prompt}`,
          );
          // Write the wording that matches the variant, so the text reads the
          // way the paper prints it.
          out.push(
            question.variant === "views"
              ? `= ${{ true: "YES", false: "NO", noInfo: "NG" }[question.answer]}`
              : `= ${{ true: "TRUE", false: "FALSE", noInfo: "NI" }[question.answer]}`,
          );
          break;
        case "match":
          out.push(`${question.number} MATCH ${question.label}`);
          out.push(`= ${question.answer}`);
          break;
        case "gap":
          out.push(`${question.number} GAP ${question.sentence ?? ""}`.trimEnd());
          out.push(`= ${question.accepted.join(" / ")}`);
          break;
      }
    }
  });

  return out;
}

export { LETTERS };
