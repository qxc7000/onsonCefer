import "dotenv/config";
/**
 * Sample sittings, so the admin screens have something to show on a fresh
 * machine. Development only — it refuses to touch a database that already
 * has sittings in it.
 *
 * Run with: npm run seed:sittings
 */
import { deflateSync } from "node:zlib";
import { prisma } from "@/lib/db/client";
import { saveMedia, rememberName } from "@/lib/media";
import { MULTILEVEL, shapeOf } from "@/lib/exam/spec";

/**
 * A page of handwriting as a real PNG, written by hand because the project
 * has no image library and a seed script is not worth adding one for. Ruled
 * lines with dark runs on them: not convincing handwriting, but a genuine
 * image the browser will actually draw.
 */
function pageImage(page: number, seed: number): Buffer {
  const w = 300;
  const h = 410;
  let r = seed * 9301 + page * 49297;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);

  const rows: Buffer[] = [];
  for (let y = 0; y < h; y++) {
    const row = Buffer.alloc(1 + w * 3, 0xfd);
    row[0] = 0; // no per-row filter
    const ruled = y > 50 && (y - 50) % 17 === 0;
    // Where the "ink" sits on this line, and how far across it runs.
    const inked = y > 50 && (y - 50) % 17 > 2 && (y - 50) % 17 < 9;
    const end = inked ? 25 + rnd() * 240 : 0;
    for (let x = 0; x < w; x++) {
      const i = 1 + x * 3;
      if (ruled && x > 18 && x < w - 18) {
        row[i] = 0xc7; row[i + 1] = 0xd4; row[i + 2] = 0xea;
      } else if (inked && x > 25 && x < end && rnd() > 0.35) {
        row[i] = 0x1f; row[i + 1] = 0x3a; row[i + 2] = 0x8a;
      } else {
        row[i] = 0xfd; row[i + 1] = 0xfc; row[i + 2] = 0xf8;
      }
    }
    rows.push(row);
  }

  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolour
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(Buffer.concat(rows))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** A second of silence, so the players have something real to load. */
function silence(seconds: number): Buffer {
  const rate = 8000;
  const samples = rate * seconds;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + samples, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate, 28);
  header.writeUInt16LE(1, 32);
  header.writeUInt16LE(8, 34);
  header.write("data", 36);
  header.writeUInt32LE(samples, 40);
  return Buffer.concat([header, Buffer.alloc(samples, 128)]);
}

async function storePage(name: string, page: number, seed: number): Promise<string> {
  const png = pageImage(page, seed);
  const saved = await saveMedia(new Uint8Array(png), "image/png");
  await rememberName(saved.id, `${name} page ${page}.png`, saved.bytes, "image/png");
  return saved.id;
}

async function main(): Promise<void> {
  if ((await prisma.sitting.count()) > 0) {
    console.log("There are already sittings here. Nothing seeded.");
    return;
  }

  const speaking = shapeOf(MULTILEVEL, "speaking").speakingParts ?? [];
  const today = new Date();
  const day = (back: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - back);
    d.setHours(9, 0, 0, 0);
    return d;
  };

  type Spec = {
    number: number;
    first: string;
    last: string;
    username: string;
    back: number;
    kind: "FULL" | "SINGLE";
    sections: Array<{
      skill: "LISTENING" | "READING" | "WRITING" | "SPEAKING";
      state: "AWAITING_UPLOAD" | "MARKING" | "DONE";
      raw?: number;
      pages?: number;
    }>;
    sent?: boolean;
  };

  const people: Spec[] = [
    {
      number: 141, first: "Aziz", last: "Karimov", username: "aziz_k", back: 0, kind: "FULL",
      sections: [
        { skill: "LISTENING", state: "DONE", raw: 27 },
        { skill: "READING", state: "DONE", raw: 22 },
        { skill: "WRITING", state: "AWAITING_UPLOAD" },
        { skill: "SPEAKING", state: "MARKING" },
      ],
    },
    {
      number: 142, first: "Madina", last: "Rashidova", username: "madina_r", back: 0, kind: "FULL",
      sections: [
        { skill: "LISTENING", state: "DONE", raw: 31 },
        { skill: "READING", state: "DONE", raw: 29 },
        { skill: "WRITING", state: "MARKING", pages: 2 },
        { skill: "SPEAKING", state: "DONE", raw: 17 },
      ],
    },
    {
      number: 143, first: "Javohir", last: "Tursunov", username: "javohir", back: 0, kind: "SINGLE",
      sections: [{ skill: "SPEAKING", state: "MARKING" }],
    },
    {
      number: 139, first: "Bobur", last: "Nazarov", username: "bobur_n", back: 0, kind: "SINGLE",
      sections: [{ skill: "WRITING", state: "MARKING", pages: 2 }],
    },
    {
      number: 138, first: "Shahzoda", last: "Aliyeva", username: "shahzoda", back: 0, kind: "FULL",
      sections: [
        { skill: "LISTENING", state: "DONE", raw: 24 },
        { skill: "READING", state: "DONE", raw: 26 },
        { skill: "WRITING", state: "DONE", raw: 11, pages: 1 },
        { skill: "SPEAKING", state: "DONE", raw: 15 },
      ],
      sent: true,
    },
    {
      number: 135, first: "Kamola", last: "Ergasheva", username: "kamola_e", back: 0, kind: "SINGLE",
      sections: [{ skill: "READING", state: "DONE", raw: 19 }],
      sent: true,
    },
  ];

  for (const p of people) {
    const student = await prisma.student.create({
      data: {
        telegramId: `seed-${p.number}`,
        firstName: p.first,
        lastName: p.last,
        username: p.username,
      },
    });
    const sitting = await prisma.sitting.create({
      data: {
        number: p.number,
        studentId: student.id,
        date: day(p.back),
        kind: p.kind,
        resultSentAt: p.sent ? day(p.back) : null,
      },
    });

    for (const s of p.sections) {
      const section = await prisma.sittingSection.create({
        data: {
          sittingId: sitting.id,
          skill: s.skill,
          state: s.state,
          rawScore: s.raw ?? null,
          markedAt: s.state === "DONE" ? day(p.back) : null,
        },
      });

      for (let i = 0; i < (s.pages ?? 0); i++) {
        await prisma.writingPage.create({
          data: {
            sectionId: section.id,
            mediaId: await storePage(`${p.first} ${p.last}`, i + 1, p.number),
            order: i,
          },
        });
      }

      if (s.skill === "SPEAKING") {
        for (const part of speaking) {
          const wav = silence(Math.min(part.speakSeconds, 3));
          const saved = await saveMedia(new Uint8Array(wav), "audio/wav");
          await rememberName(saved.id, `#${p.number} part ${part.part}.wav`, saved.bytes, "audio/wav");
          await prisma.recording.create({
            data: {
              sectionId: section.id,
              part: part.part,
              mediaId: saved.id,
              seconds: part.speakSeconds,
            },
          });
        }
      }
    }
    console.log(`#${p.number} ${p.first} ${p.last} — ${p.sections.length} sections`);
  }
  console.log("done");
}

main().then(() => process.exit(0));
