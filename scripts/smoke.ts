import "dotenv/config";
import { randomBytes } from "node:crypto";
import { createSessionToken } from "@/lib/admin/session";
import { webCookie } from "@/lib/auth/web-session";
import { prisma } from "@/lib/db/client";
import { en, LANG_COOKIE, type Lang } from "@/lib/i18n/dict";

/**
 * Every page, every role, both languages — does it render at all?
 *
 * This exists because `/admin/papers/[id]/feedback` returned 500 for days
 * while `npm test`, `tsc` and `next build` all passed: a client-only helper
 * called from a server component is a runtime fault and nothing but a real
 * request finds it. So this makes real requests.
 *
 * It is not a test of behaviour. It asks three questions of each page:
 * did it answer, did it answer with the error screen, and did it leak a
 * dictionary key instead of a sentence.
 *
 *   npm run smoke                      # against localhost:3000, every role
 *   npm run smoke -- --base=https://cefermock.chinozlik.uz --visitor
 *
 * `--visitor` makes no sessions and touches no database. That is the only
 * mode that may be pointed at the live site: the others create and then
 * delete rows, and live is not a place to create rows.
 */

const args = process.argv.slice(2);
const BASE = (args.find((a) => a.startsWith("--base="))?.slice(7) ?? "http://localhost:3000").replace(/\/$/, "");
const VISITOR_ONLY = args.includes("--visitor");

type Who = "visitor" | "student" | "teacher" | "admin";
const ALL: Who[] = ["visitor", "student", "teacher", "admin"];

type Page = {
  path: string;
  who: Who[];
  /** What a good answer looks like. Default: 200 after following redirects. */
  expect?: "page" | "404";
};

/** Where a route's id comes from. Resolved against the database at startup. */
type Ids = {
  test: string | null;
  sample: string | null;
  paper: string | null;
  reviewPaper: string | null;
  user: string | null;
};

function pages(ids: Ids): Page[] {
  const list: Page[] = [
    { path: "/", who: ALL },
    { path: "/faq", who: ALL },
    { path: "/tests", who: ALL },
    // /sample calls notFound() when no sample is published, which is a
    // true answer about the catalogue rather than a fault in the page.
    { path: "/sample", who: ALL, expect: ids.sample ? "page" : "404" },
    { path: "/book", who: ALL },
    { path: "/login", who: ALL },
    { path: "/staff", who: ALL },
    { path: "/profile", who: ALL },
    { path: "/centre", who: ["visitor"] },
    { path: "/forbidden", who: ALL },
    { path: "/no-such-page", who: ["visitor"], expect: "404" },

    { path: "/teach", who: ["student", "teacher", "admin"] },
    { path: "/teach/review", who: ["teacher", "admin"] },
    { path: "/teach/mark/writing", who: ["teacher", "admin"] },
    { path: "/teach/mark/speaking", who: ["teacher", "admin"] },
    // Listening and Reading are marked by the computer against the answer
    // key, so there is no queue and no screen for them. A 404 is the right
    // answer and this is here to keep it that way.
    { path: "/teach/mark/listening", who: ["teacher", "admin"], expect: "404" },
    { path: "/teach/mark/reading", who: ["teacher", "admin"], expect: "404" },

    { path: "/admin", who: ["visitor", "admin"] },
    { path: "/admin/login", who: ["visitor"] },
    { path: "/admin/bookings", who: ["admin"] },
    { path: "/admin/sittings", who: ["admin"] },
    { path: "/admin/users", who: ["admin"] },
    { path: "/admin/settings", who: ["admin"] },
    { path: "/admin/teachers", who: ["admin"] },
    { path: "/admin/papers", who: ["admin"] },
    { path: "/admin/papers/import", who: ["admin"] },
  ];

  // Pages that need something in the database. A machine with an empty
  // catalogue skips them and says so, rather than failing for want of data.
  if (ids.test) {
    list.push({ path: `/tests/${ids.test}`, who: ALL });
    // Not /sit: starting a test spends an attempt, which is a thing to do
    // on purpose and never as a side effect of a health check.
    list.push({ path: `/tests/${ids.test}/start`, who: ["student"] });
  }
  if (ids.sample) list.push({ path: `/sample/${ids.sample}`, who: ALL });
  if (ids.paper) {
    list.push({ path: `/admin/papers/${ids.paper}`, who: ["admin"] });
    list.push({ path: `/admin/papers/${ids.paper}/feedback`, who: ["admin"] });
    list.push({ path: `/admin/papers/${ids.paper}/as-candidate`, who: ["admin"] });
  }
  if (ids.reviewPaper) list.push({ path: `/teach/review/${ids.reviewPaper}`, who: ["teacher", "admin"] });
  if (ids.user) list.push({ path: `/admin/users/${ids.user}`, who: ["admin"] });

  return list;
}

/** Pages that must not exist any more. A 404 is the pass. */
const GONE = ["/admin/teachers/staff", "/admin/mark/writing", "/admin/mark/speaking"];

// ---------------------------------------------------------------- the checks

const ERROR_SCREEN = ["Something went wrong", "Nimadir xato ketdi", "Application error", "missing required error components"];

/** The dictionary's own top level, so "site.error.title" on a page is caught. */
const DICT_KEY = new RegExp(`\\b(?:${Object.keys(en).join("|")})(?:\\.[A-Za-z0-9]+)+\\b`, "g");

function text(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ");
}

function faults(body: string): string[] {
  const out: string[] = [];
  const shown = text(body);
  for (const phrase of ERROR_SCREEN) if (shown.includes(phrase)) out.push(`the error screen ("${phrase}")`);
  const keys = [...new Set(shown.match(DICT_KEY) ?? [])];
  if (keys.length > 0) out.push(`a raw dictionary key (${keys.slice(0, 3).join(", ")})`);
  for (const ghost of ["undefined", "NaN", "[object Object]"]) {
    if (shown.includes(` ${ghost} `) || shown.includes(`>${ghost}<`)) out.push(`"${ghost}" in the page`);
  }
  return out;
}

// ---------------------------------------------------------------- the session

type Session = { cookies: string[]; cleanup: () => Promise<void> };

const NOTHING: Session = { cookies: [], cleanup: async () => {} };

/**
 * A student, a teacher and an admin that exist for the length of this run.
 *
 * Made with the same primitives the application uses — a `StudentSession`
 * row for the website cookie, a signed JWT for the panel — so that what is
 * being tested is the real gate and not a back door around it.
 */
async function makeSessions(): Promise<{ sessions: Record<Who, Session>; ids: Ids }> {
  const tag = randomBytes(4).toString("hex");

  const student = await prisma.student.create({
    data: { telegramId: `smoke-student-${tag}`, firstName: "Smoke", lastName: "Student", lang: "EN" },
  });
  const teacher = await prisma.student.create({
    data: { telegramId: `smoke-teacher-${tag}`, firstName: "Smoke", lastName: "Teacher", lang: "EN" },
  });
  // Written straight in rather than through setRole, which would take each
  // section off the teacher who really has it.
  await prisma.teacherRole.create({
    data: { studentId: teacher.id, review: true, mark: ["LISTENING", "READING", "WRITING", "SPEAKING"] },
  });
  const admin = await prisma.user.create({
    data: {
      name: "Smoke admin",
      login: `smoke-admin-${tag}`,
      // Never signed in to: the cookie is minted below. The hash is random
      // so there is no password that opens it even while it exists.
      passwordHash: `smoke$${randomBytes(32).toString("base64url")}`,
      role: "SUPERADMIN",
    },
  });

  const webFor = async (studentId: string) => {
    const id = randomBytes(32).toString("base64url");
    await prisma.studentSession.create({
      data: { id, studentId, expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    });
    return `${webCookie.name}=${id}`;
  };

  const sessions: Record<Who, Session> = {
    visitor: NOTHING,
    student: { cookies: [await webFor(student.id)], cleanup: async () => {} },
    teacher: { cookies: [await webFor(teacher.id)], cleanup: async () => {} },
    admin: {
      cookies: [`onsoncefer_staff=${await createSessionToken({ userId: admin.id, role: "SUPERADMIN", name: admin.name })}`],
      cleanup: async () => {},
    },
  };

  const cleanup = async () => {
    await prisma.student.deleteMany({ where: { telegramId: { in: [student.telegramId, teacher.telegramId] } } });
    await prisma.user.deleteMany({ where: { id: admin.id } });
  };
  sessions.student.cleanup = cleanup;

  const forSale = await prisma.paper.findFirst({
    where: { published: true, freeSample: false, inUse: true },
    select: { id: true },
  });
  const sample = await prisma.paper.findFirst({ where: { published: true, freeSample: true }, select: { id: true } });
  const paper = await prisma.paper.findFirst({ select: { id: true }, orderBy: { createdAt: "desc" } });
  const reviewPaper = await prisma.paper.findFirst({ where: { forReview: true }, select: { id: true } });

  return {
    sessions,
    ids: {
      test: forSale?.id ?? null,
      sample: sample?.id ?? null,
      paper: paper?.id ?? null,
      reviewPaper: reviewPaper?.id ?? null,
      user: student.id,
    },
  };
}

// ---------------------------------------------------------------- the walking

type Result = { line: string; failed: boolean };

async function visit(path: string, who: Who, lang: Lang, session: Session, expect: Page["expect"]): Promise<Result> {
  const cookie = [...session.cookies, `${LANG_COOKIE}=${lang}`].join("; ");
  const hops: string[] = [];
  let url = `${BASE}${path}`;
  let response: Response;

  for (let i = 0; ; i++) {
    response = await fetch(url, { headers: { cookie }, redirect: "manual" });
    const to = response.headers.get("location");
    if (!to || response.status < 300 || response.status >= 400) break;
    if (i === 5) return { line: `${path} [${who}/${lang}] redirects in a circle: ${hops.join(" → ")}`, failed: true };
    url = new URL(to, url).toString();
    hops.push(new URL(url).pathname);
  }

  const where = hops.length > 0 ? ` → ${hops[hops.length - 1]}` : "";
  const body = await response.text();
  const wanted = expect === "404" ? 404 : 200;

  if (response.status !== wanted) {
    return { line: `${path} [${who}/${lang}]${where} answered ${response.status}, wanted ${wanted}`, failed: true };
  }
  const found = faults(body);
  if (found.length > 0) {
    return { line: `${path} [${who}/${lang}]${where} shows ${found.join(" and ")}`, failed: true };
  }
  return { line: `${path} [${who}/${lang}]${where} ok`, failed: false };
}

async function main(): Promise<void> {
  const reachable = await fetch(BASE, { redirect: "manual" }).catch(() => null);
  if (!reachable) {
    console.error(`Nothing is answering at ${BASE}. Start it with npm run dev.`);
    process.exit(1);
  }

  const { sessions, ids } =
    VISITOR_ONLY
      ? {
          sessions: { visitor: NOTHING, student: NOTHING, teacher: NOTHING, admin: NOTHING } as Record<Who, Session>,
          ids: { test: null, sample: null, paper: null, reviewPaper: null, user: null } as Ids,
        }
      : await makeSessions();

  const failures: string[] = [];
  let checked = 0;

  if (!VISITOR_ONLY) {
    // Said out loud, because a green run on a machine with no catalogue
    // has checked far less than a green run on one with a mock in it.
    const missing = [
      !ids.test && "no test is for sale",
      !ids.sample && "no sample is published",
      !ids.reviewPaper && "no paper is out for review",
    ].filter(Boolean);
    if (missing.length > 0) console.log(`  · skipped: ${missing.join(", ")}`);
  }

  try {
    for (const page of pages(ids)) {
      for (const who of page.who) {
        if (VISITOR_ONLY && who !== "visitor") continue;
        for (const lang of ["en", "uz"] as Lang[]) {
          const result = await visit(page.path, who, lang, sessions[who], page.expect);
          checked++;
          if (result.failed) {
            failures.push(result.line);
            console.log(`  ✗ ${result.line}`);
          }
        }
      }
    }
    // Only with an admin session. To a visitor the middleware turns every
    // /admin path into the login page before routing, so a page that is
    // gone and a page that is merely private answer exactly alike — the
    // check would fail on live for a reason that has nothing to do with
    // the pages being gone.
    if (VISITOR_ONLY) {
      console.log("  · skipped: the retired /admin pages — a visitor is sent to the login page either way");
    } else {
      for (const path of GONE) {
        const result = await visit(path, "admin", "en", sessions.admin, "404");
        checked++;
        if (result.failed) {
          failures.push(`${path} still answers; it was removed in Job 1`);
          console.log(`  ✗ ${path} still answers; it was removed in Job 1`);
        }
      }
    }
  } finally {
    await sessions.student.cleanup();
    await prisma.$disconnect();
  }

  console.log(
    `\n${checked} requests to ${BASE}${VISITOR_ONLY ? " as a visitor" : ""}: ` +
      (failures.length === 0 ? "all fine." : `${failures.length} bad.`),
  );
  if (failures.length > 0) process.exit(1);
}

main();
