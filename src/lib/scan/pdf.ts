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
export class ScannedPdf extends Error {
  constructor(
    readonly pages: number,
    readonly withText: number,
  ) {
    super(
      `This PDF is images of pages, not text — only ${withText} of ${pages} pages carry any. ` +
        "A paper cannot be taken from it yet.",
    );
    this.name = "ScannedPdf";
  }
}

export async function readPdf(
  path: string,
  options: {
    onPage?: (done: number, total: number) => void;
    /**
     * Read a scan anyway, with OCR. Off by default: OCR drops a heading here
     * and there, which puts a section boundary a page out, and a paper that
     * is quietly one page wrong is worse than one that was refused. Reading
     * images properly is a separate job for a model that can see.
     */
    ocr?: boolean;
  } = {},
): Promise<Document> {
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
  const scanned = withText < pages.length / 4;

  // A scan has to be read before it can be indexed. OCR is enough for that:
  // headings are large, plain and well separated, which is the easiest thing
  // OCR does. Reading the *content* accurately is a different problem and a
  // different tool.
  if (scanned && !options.ocr) throw new ScannedPdf(pages.length, withText);
  if (scanned) await ocrInto(path, pages, options.onPage);

  return { path, pages, scanned };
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

/**
 * Renders one page to a PNG, for the pages a model has to read.
 *
 * pdftoppm zero-pads the page number in the name it writes, to the width of
 * the document's page count — page 20 of a 165-page book is `-020.png`, not
 * `-20.png`. Guessing the name finds nothing; the directory is read instead.
 */
export async function pageToImage(
  path: string,
  index: number,
  outPrefix: string,
  dpi = 200,
): Promise<string> {
  await run("pdftoppm", [
    "-png",
    "-r",
    String(dpi),
    "-f",
    String(index),
    "-l",
    String(index),
    path,
    outPrefix,
  ]);

  const { dirname, basename, join } = await import("node:path");
  const { readdir } = await import("node:fs/promises");
  const dir = dirname(outPrefix);
  const stem = basename(outPrefix);
  const names = await readdir(/*turbopackIgnore: true*/ dir);
  const hit = names.find(
    (name) =>
      name.startsWith(`${stem}-`) &&
      name.endsWith(".png") &&
      Number(name.slice(stem.length + 1, -4)) === index,
  );
  if (!hit) throw new Error(`pdftoppm wrote no image for page ${index}.`);
  return join(dir, hit);
}

/**
 * Fills in the text of pages that carry none, by rendering and reading them.
 *
 * Deliberately page by page with a temporary file each: a 165-page book at
 * 200 dpi is several gigabytes of PNG if rendered all at once, and nothing
 * here needs more than one page in hand.
 */
async function ocrInto(
  path: string,
  pages: Page[],
  onPage?: (done: number, total: number) => void,
): Promise<void> {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");

  const dir = await mkdtemp(/*turbopackIgnore: true*/ join(tmpdir(), "scan-"));
  try {
    for (const page of pages) {
      if (page.characters > 10) continue;
      try {
        const image = await pageToImage(path, page.index, join(dir, "p"));
        const { stdout } = await run("tesseract", [image, "stdout", "--psm", "6"]);
        page.text = stdout.trimEnd();
        page.characters = page.text.replace(/\s/g, "").length;
        await rm(/*turbopackIgnore: true*/ image, { force: true });
      } catch {
        // A page that will not render or read stays empty rather than
        // stopping the whole book.
      }
      onPage?.(page.index, pages.length);
    }
  } finally {
    await rm(/*turbopackIgnore: true*/ dir, { recursive: true, force: true });
  }
}
