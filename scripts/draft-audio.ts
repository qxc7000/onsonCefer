import "dotenv/config";
import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { prisma } from "@/lib/db/client";

const run = promisify(execFile);

/**
 * Draft Listening audio, for testing the player on this Mac only.
 *
 * It reads a part's script, speaks each turn in a different macOS voice,
 * joins the pieces, and attaches the result to the part on the dev server.
 *
 *   npm run draft-audio -- <paper-slug>          # every part
 *   npm run draft-audio -- <paper-slug> 3        # one part
 *   npm run draft-audio -- --list                # paper slugs with scripts
 *
 * APPLE'S VOICES ARE LICENSED FOR PERSONAL, NON-COMMERCIAL USE ONLY.
 * Nothing this makes may go near the live site. The files land in
 * draft-audio/, which is gitignored, and the deploy refuses to run if any
 * of them are about to be uploaded — see ops/check-no-draft-audio.sh.
 *
 * Before selling, the same scripts go to ElevenLabs or Azure, or real
 * recordings are uploaded in admin. This tool is scaffolding.
 */

const OUT = path.join(process.cwd(), "draft-audio");
const SITE = process.env.DEV_SITE_URL ?? "http://localhost:3000";

/**
 * A voice per speaker, chosen so two people in one recording never sound
 * alike. British first, because the multilevel paper leans that way.
 */
const VOICES: Record<string, string> = {
  MAN: "Daniel",
  WOMAN: "Shelley",
  "MAN 2": "Fred",
  "WOMAN 2": "Samantha",
  BOY: "Rocko (English (UK))",
  GIRL: "Sandy (English (UK))",
  NARRATOR: "Reed (English (UK))",
  PRESENTER: "Daniel",
  INTERVIEWER: "Shelley",
  GUIDE: "Flo (English (UK))",
  TEACHER: "Kathy",
  STUDENT: "Albert",
};
const FALLBACKS = ["Daniel", "Shelley", "Fred", "Samantha", "Reed (English (UK))", "Flo (English (UK))"];

/** One line of script: who says it, and what. */
type Turn = { speaker: string; text: string };

/**
 * Reads "MAN: Good morning." into a turn.
 *
 * A line with no speaker continues the one above, because a long speech
 * wraps in the editor and should not become a second voice.
 */
export function readScript(script: string): Turn[] {
  const turns: Turn[] = [];
  for (const raw of script.split("\n")) {
    const line = raw.trim();
    if (line === "") continue;
    // A pause marker is content for the ear, not for a voice.
    const pause = /^\[(?:pause|silence)\s*(\d+)?\s*(?:s|sec|seconds)?\]$/i.exec(line);
    if (pause) {
      turns.push({ speaker: "__PAUSE__", text: pause[1] ?? "2" });
      continue;
    }
    const spoken = /^([A-Z][A-Z0-9 .'-]{0,24}):\s*(.*)$/.exec(line);
    if (spoken && spoken[2] !== "") {
      turns.push({ speaker: spoken[1].trim().toUpperCase(), text: spoken[2].trim() });
    } else if (turns.length > 0 && turns[turns.length - 1].speaker !== "__PAUSE__") {
      turns[turns.length - 1].text += ` ${line}`;
    } else {
      turns.push({ speaker: "NARRATOR", text: line });
    }
  }
  return turns;
}

/** A stable voice for a speaker the table does not name. */
function voiceFor(speaker: string, seen: Map<string, string>): string {
  const known = VOICES[speaker];
  if (known) return known;
  const already = seen.get(speaker);
  if (already) return already;
  const picked = FALLBACKS[seen.size % FALLBACKS.length];
  seen.set(speaker, picked);
  return picked;
}

/** A WAV of silence, matching what `say` produces, for a scripted pause. */
async function silence(seconds: number, to: string): Promise<void> {
  const rate = 22050;
  const frames = Math.round(rate * seconds);
  const data = Buffer.alloc(frames * 2);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  await writeFile(to, Buffer.concat([header, data]));
}

/** Speak the turns, join them, and hand back an m4a. */
async function makeAudio(turns: Turn[], into: string, name: string): Promise<string> {
  const pieces: string[] = [];
  const seen = new Map<string, string>();

  for (const [i, turn] of turns.entries()) {
    const wav = path.join(into, `${name}-${String(i).padStart(3, "0")}.wav`);
    if (turn.speaker === "__PAUSE__") {
      await silence(Number(turn.text) || 2, wav);
    } else {
      // One sample rate throughout, or the join produces noise.
      await run("say", ["-v", voiceFor(turn.speaker, seen), "--data-format=LEI16@22050", "-o", wav, turn.text]);
    }
    pieces.push(wav);
  }

  // Joined with Python's wave module: this Mac has no ffmpeg or sox, and
  // afconvert converts one file at a time rather than concatenating.
  const joined = path.join(into, `${name}.wav`);
  const python = `
import wave, sys
out = wave.open(sys.argv[1], "wb")
first = True
for f in sys.argv[2:]:
    w = wave.open(f, "rb")
    if first:
        out.setparams(w.getparams()); first = False
    out.writeframes(w.readframes(w.getnframes()))
    w.close()
out.close()
`;
  await run("python3", ["-c", python, joined, ...pieces]);

  const m4a = path.join(into, `${name}.m4a`);
  await run("afconvert", [joined, "-f", "mp4f", "-d", "aac", m4a]);

  for (const piece of pieces) await rm(piece, { force: true });
  await rm(joined, { force: true });
  return m4a;
}

/** Seconds of the finished file, as the player wants to print. */
async function lengthOf(file: string): Promise<number> {
  const { stdout } = await run("afinfo", [file]);
  const found = /estimated duration: ([\d.]+)/.exec(stdout);
  return found ? Math.round(Number(found[1])) : 0;
}

/**
 * Upload through the API meant for machines.
 *
 * Not the admin route: that one wants a staff cookie, and a cookie
 * belongs to the person who signed in. POST /api/media exists for exactly
 * this — a worker putting a file on the server with a shared token — so
 * the tool uses it and never asks anybody for a password.
 */
async function upload(file: string): Promise<string> {
  const token = process.env.IMPORT_TOKEN;
  if (!token) throw new Error("IMPORT_TOKEN is not set — see .env.example");

  const body = new FormData();
  body.set("file", new File([await readFile(file)], path.basename(file), { type: "audio/mp4" }));
  const reply = await fetch(`${SITE}/api/media`, {
    method: "POST",
    body,
    headers: { authorization: `Bearer ${token}` },
  });
  // The multipart form takes several files at once, so it answers with a
  // list rather than one id.
  const result = (await reply.json()) as {
    saved?: { id: string }[];
    failed?: { reason: string }[];
    error?: string;
  };
  const id = result.saved?.[0]?.id;
  if (!reply.ok || !id) {
    throw new Error(result.failed?.[0]?.reason ?? result.error ?? `upload failed (${reply.status})`);
  }
  return id;
}

async function main(): Promise<void> {
  const [slug, onlyPart] = process.argv.slice(2);

  if (!slug || slug === "--list") {
    const papers = await prisma.paper.findMany({
      where: { skill: "LISTENING", parts: { some: { script: { not: null } } } },
      select: {
        slug: true,
        title: true,
        parts: { orderBy: { number: "asc" }, select: { number: true, script: true } },
      },
    });
    if (papers.length === 0) console.log("No Listening paper has a script yet.");
    for (const p of papers) {
      const withScript = p.parts.filter((x) => x.script).map((x) => x.number);
      console.log(`${p.slug}  —  ${p.title}  (parts with a script: ${withScript.join(", ") || "none"})`);
    }
    await prisma.$disconnect();
    return;
  }

  const paper = await prisma.paper.findUnique({
    where: { slug },
    select: { id: true, title: true, parts: { orderBy: { number: "asc" }, select: { id: true, number: true, script: true } } },
  });
  if (!paper) {
    console.error(`No paper with the slug "${slug}".`);
    process.exitCode = 1;
    await prisma.$disconnect();
    return;
  }

  await mkdir(OUT, { recursive: true });
  const wanted = onlyPart ? paper.parts.filter((p) => p.number === Number(onlyPart)) : paper.parts;

  for (const part of wanted) {
    if (!part.script?.trim()) {
      console.log(`part ${part.number}: no script, skipped`);
      continue;
    }
    const turns = readScript(part.script);
    const name = `${slug}-part-${part.number}`;
    process.stdout.write(`part ${part.number}: ${turns.length} turns … `);

    const m4a = await makeAudio(turns, OUT, name);
    const seconds = await lengthOf(m4a);
    const id = await upload(m4a);

    await prisma.part.update({
      where: { id: part.id },
      data: { audioId: id, audioSeconds: seconds },
    });
    console.log(`${seconds}s, attached (${id})`);
  }

  console.log(`\nDraft audio is in ${path.relative(process.cwd(), OUT)}/ and stays on this Mac.`);
  await prisma.$disconnect();
}

void main();
