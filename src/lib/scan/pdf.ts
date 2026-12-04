import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

export type Page = {
  /** Position in the file, counting from 1. Never the printed number. */
  index: number;
  text: string;
  /** How much text came off the page. Near zero means it is a scan. */
  characters: number;
};

export type Document = {
  path: string;
  pages: Page[];
  /** True when most pages carry no text, so they are images of pages. */
  scanned: boolean;
};

/**
 * A PDF as pages of text.
 *
 * Pages are addressed by their position in the file and nothing else. The
 * number printed on a page is a different number — the cover, the title page
 * and the contents push it out by a different amount in every book, and the
 * offset sometimes changes part-way through. Anything that depends on the
 * printed number is wrong on the next book.
 *
 * `pdftotext -layout` keeps columns apart, which matters: read a two-column
 * page without it and you get a passage interleaved with its own questions.
 */
export async function readPdf(path: string): Promise<Document> {
  const count = await pageCount(path);
  const pages: Page[] = [];

  for (let index = 1; index <= count; index++) {
    const { stdout } = await run("pdftotext", [
      "-layout",
      "-f",
      String(index),
      "-l",
      String(index),
      path,
      "-",
    ]);
    const text = stdout.replace(/\f/g, "").trimEnd();
    pages.push({ index, text, characters: text.replace(/\s/g, "").length });
  }

  // The test is near-zero, not "not much". A scanned page yields literally
  // nothing, because its words are pixels; a sparse page of a real book —
  // a part title and one instruction — still yields a line or two, and must
  // not be mistaken for an image.
  const withText = pages.filter((p) => p.characters > 10).length;
  return { path, pages, scanned: withText < pages.length / 4 };
}

async function pageCount(path: string): Promise<number> {
  const { stdout } = await run("pdfinfo", [path]).catch(async () => {
    // pdfinfo is not always installed; pdftotext can still tell us by
    // walking until it refuses.
    return { stdout: "" };
  });
  const hit = /^Pages:\s+(\d+)/m.exec(stdout);
  if (hit) return Number(hit[1]);

  let n = 0;
  for (;;) {
    try {
      await run("pdftotext", ["-f", String(n + 1), "-l", String(n + 1), path, "-"]);
      n += 1;
      if (n > 2000) break;
    } catch {
      break;
    }
  }
  return n;
}

/** Renders one page to a PNG, for the pages a vision model has to read. */
export async function pageToImage(
  path: string,
  index: number,
  outPrefix: string,
): Promise<string> {
  await run("pdftoppm", [
    "-png",
    "-r",
    "150",
    "-f",
    String(index),
    "-l",
    String(index),
    path,
    outPrefix,
  ]);
  // pdftoppm names its output <prefix>-<page>.png, zero-padded to the width
  // of the highest page number it was asked for.
  return `${outPrefix}-${index}.png`;
}
