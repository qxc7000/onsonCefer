"use client";
// The whole candidate journey on a centre PC:
// Telegram QR → choose mock → each section in order → finished → back to QR.
// Every server call comes in as a prop, so this file never touches the database.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PaperRunner, type CentreFinish } from "@/components/PaperRunner";
import type { LoginActions } from "@/components/auth/TelegramLogin";
import { CentreNotice, FinishedScreen, type CentreSkill } from "./CentreScreens";
import { TicketsScreen, type Ticket } from "./TicketsScreen";
import { CentreLogin } from "./CentreLogin";
import { SpeakingCentre } from "./SpeakingCentre";
import { WritingOnPaper } from "./WritingOnPaper";
import type { ReadingPaper } from "@/lib/exam/types";
// From the pure module, never from resume.ts: that one talks to the
// database, and importing a value from it drags Prisma into the browser.
import { newest, type ResumeState, type SectionProgress } from "@/lib/centre/progress";

export type CentreStudent = { firstName: string; username: string | null };

export type CentreActions = LoginActions & {
  /** What this student has paid for and not yet sat, on this computer. */
  myTickets: () => Promise<Ticket[]>;
  /** Begin, or pick up, the section a ticket names. */
  startTicket: (ticketId: string) => Promise<{ sittingId: string; sections: CentreSkill[]; papers: Partial<Record<CentreSkill, ReadingPaper>> }>;
  /** Stamp the moment a section is entered. Idempotent: it never restarts a running clock. */
  beginSection: (sittingId: string, section: CentreSkill) => Promise<void>;
  /** Store what has been done so far, so an interrupted attempt can be resumed. */
  saveProgress: (sittingId: string, section: CentreSkill, progress: SectionProgress) => Promise<void>;
  /** Re-issue the student session, so it cannot expire mid-exam. */
  touchSession: () => Promise<void>;
  /** The clock ran out while nobody was at the screen: hand in what was saved. */
  handInExpired: (sittingId: string, section: CentreSkill) => Promise<void>;
  /** Listening / Reading done: store the count. */
  finishCounted: (sittingId: string, section: "listening" | "reading", result: { correct: number; total: number; answers: Record<string, string> }) => Promise<void>;
  /** Writing done on paper: section becomes AWAITING_UPLOAD. */
  finishWriting: (sittingId: string) => Promise<void>;
  /** One Speaking recording. FormData fields: sittingId, part, seconds, audio (Blob). */
  uploadRecording: (form: FormData) => Promise<void>;
  /** All 8 stored: section becomes MARKING. */
  finishSpeaking: (sittingId: string) => Promise<void>;
  /** Who is signed in on this PC, if anyone. Used to recover a stuck QR screen. */
  whoami: () => Promise<CentreStudent | null>;
  /** End the student session (clear the cookie). */
  logout: () => Promise<void>;
};

type Stage =
  | { name: "login" }
  | { name: "choose" }
  | { name: "exam"; sittingId: string; sections: CentreSkill[]; papers: Partial<Record<CentreSkill, ReadingPaper>>; at: number; resumed?: ResumeState }
  | { name: "finished"; tookWriting: boolean };


/**
 * Where the browser's copy of an attempt lives.
 *
 * Two copies are kept because they fail differently: localStorage survives
 * a reload or a browser crash and is written on every keystroke, while the
 * server copy survives the whole machine dying but is only written every
 * thirty seconds. On resume the newer of the two wins.
 */
const progressKey = (sittingId: string, skill: CentreSkill) => `cefermock:${sittingId}:${skill}`;

/**
 * The browser's copy, read through useSyncExternalStore.
 *
 * It cannot simply be read during render: the server has no localStorage,
 * so the two would paint different things and React would throw away the
 * tree as a hydration failure. It cannot be read in an effect either,
 * because that is a setState during mount. This is the API meant for it —
 * one snapshot for the server (nothing) and one for the browser.
 *
 * The cache is module-level rather than a ref because getSnapshot must
 * return the same object until the stored value actually changes, or React
 * re-renders for ever.
 */
let localCache: { key: string; raw: string | null; value: SectionProgress | null } | null = null;
const noSubscribe = () => () => {};

function localSnapshot(sittingId: string, skill: CentreSkill): SectionProgress | null {
  const key = progressKey(sittingId, skill);
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    raw = null;
  }
  if (!localCache || localCache.key !== key || localCache.raw !== raw) {
    let value: SectionProgress | null = null;
    try {
      value = raw ? (JSON.parse(raw) as SectionProgress) : null;
    } catch {
      value = null;
    }
    localCache = { key, raw, value };
  }
  return localCache.value;
}

export function CentreFlow({
  limits,
  initialTickets,
  initialStudent,
  resume,
  actions,
}: {
  /** Each section's whole clock, as the server reckons it. */
  limits: Record<CentreSkill, number>;
  /** What the student has paid for, read when the page loads. */
  initialTickets: Ticket[];
  /** Set when the PC already has a student session (e.g. after a reload). */
  initialStudent: CentreStudent | null;
  /** A section this student is in the middle of. Read fresh on every page load. */
  resume: ResumeState | null;
  actions: CentreActions;
}) {
  const [student, setStudent] = useState<CentreStudent | null>(initialStudent);
  // An attempt already under way wins over the choose screen. Going back to
  // "which mock are you taking today?" with a clock still running is how an
  // attempt gets lost, so it is never offered.
  const [stage, setStage] = useState<Stage>(
    resume
      ? {
          name: "exam",
          sittingId: resume.sittingId,
          sections: [resume.skill],
          papers: { [resume.skill]: resume.paper },
          at: 0,
          resumed: resume,
        }
      : initialStudent
        ? { name: "choose" }
        : { name: "login" },
  );

  /* ---------------- tickets → start a section ---------------- */
  const [tickets, setTickets] = useState<Ticket[]>(initialTickets);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  // Read again whenever the tickets screen appears: the desk may have just
  // marked a cash payment, and the student is standing there waiting for it.
  const refreshTickets = useCallback(async () => {
    try {
      setTickets(await actions.myTickets());
    } catch {
      /* the screen keeps what it had, and has a button to try again */
    }
  }, [actions]);

  const start = async (ticketId: string) => {
    setStarting(true);
    setStartError(null);
    try {
      const r = await actions.startTicket(ticketId);
      setStage({ name: "exam", sittingId: r.sittingId, sections: r.sections, papers: r.papers, at: 0 });
    } catch (e) {
      setStartError(e instanceof Error ? e.message : "Couldn't start. Tell the desk.");
    } finally {
      setStarting(false);
    }
  };

  /* ---------------- login ---------------- */
  /** Set by endSession, so the focus check below does not undo a logout. */
  const justLoggedOut = useRef(false);

  /**
   * Finish a confirmed login.
   *
   * TelegramLogin only reports the status; the session itself was set by
   * the poll that saw CONFIRMED, so the name and username come from
   * asking the server who it let in. If that one request fails the
   * candidate gets a screen with a button on it, never a half-filled
   * choose screen with no name to put at the top of it.
   */
  const [loginStuck, setLoginStuck] = useState(false);
  const finishLogin = useCallback(async () => {
    try {
      const who = await actions.whoami();
      if (who) {
        setStudent(who);
        await refreshTickets();
        setStage({ name: "choose" });
        return;
      }
    } catch {
      /* fall through to the notice */
    }
    setLoginStuck(true);
  }, [actions, refreshTickets]);

  /**
   * Recover a login screen that missed its own confirmation.
   *
   * TelegramLogin polls its own code on focus, which covers a code still
   * waiting to be answered. This covers the other case: a code that was
   * already claimed while the page was frozen, so the session exists but
   * the screen is holding a code that can never be answered again. Only
   * the server knows that, so on focus the screen asks it.
   */
  const loginStage = stage.name === "login";
  useEffect(() => {
    if (!loginStage) return;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      // Straight after a logout the cleared cookie may not have reached the
      // browser yet, and asking now would sign them back in. The next focus
      // picks it up honestly.
      if (justLoggedOut.current) {
        justLoggedOut.current = false;
        return;
      }
      try {
        const who = await actions.whoami();
        if (who) {
          setStudent(who);
          setStage({ name: "choose" });
        }
      } catch {
        /* offline for a moment; the next focus tries again */
      }
    };
    void check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
    };
  }, [loginStage, actions]);

  /* ---------------- end of the session ---------------- */
  const loggingOut = useRef(false);
  const endSession = useCallback(async () => {
    if (loggingOut.current) return;
    loggingOut.current = true;
    try {
      await actions.logout();
    } finally {
      loggingOut.current = false;
      justLoggedOut.current = true;
      setStudent(null);
      setStage({ name: "login" });
    }
  }, [actions]);

  // Nobody started a mock: log out after 15 minutes on the choose screen.
  useEffect(() => {
    if (stage.name !== "choose") return;
    const id = setTimeout(() => void endSession(), 15 * 60 * 1000);
    return () => clearTimeout(id);
  }, [stage.name, endSession]);

  /* ---------------- an attempt under way: clocks, saving, staying signed in ---------------- */

  const examing = stage.name === "exam";
  const examSitting = examing ? stage.sittingId : null;
  const examSkill = examing ? stage.sections[stage.at] : null;

  // The session must outlive the exam. A full mock plus the gaps between
  // sections can run past the four-hour cookie, and being signed out
  // mid-Writing would lose the attempt.
  useEffect(() => {
    if (!examing) return;
    const id = setInterval(() => void actions.touchSession().catch(() => {}), 180_000);
    return () => clearInterval(id);
  }, [examing, actions]);

  // Stamp the start of the section the first time it is entered. The server
  // ignores it if the clock is already running, so a reload cannot reset it.
  useEffect(() => {
    if (!examSitting || !examSkill) return;
    void actions.beginSection(examSitting, examSkill).catch(() => {});
  }, [examSitting, examSkill, actions]);

  // The browser's copy, read once after mount. It can be up to thirty
  // seconds newer than the server's, which is exactly the work a crash
  // would otherwise lose.
  const local = useSyncExternalStore(
    noSubscribe,
    () => (resume ? localSnapshot(resume.sittingId, resume.skill) : null),
    () => null,
  );
  const catchUp = resume && local && newest(local, resume.progress) === local ? local : null;

  // The latest progress, written to localStorage on every change and sent to
  // the server at most every thirty seconds.
  const pending = useRef<SectionProgress | null>(null);
  const onProgress = useCallback(
    (p: SectionProgress) => {
      if (!examSitting || !examSkill) return;
      const stamped = { ...p, savedAt: Date.now() };
      pending.current = stamped;
      try {
        window.localStorage.setItem(progressKey(examSitting, examSkill), JSON.stringify(stamped));
      } catch {
        // Out of space or disabled. The server copy still covers them.
      }
    },
    [examSitting, examSkill],
  );

  useEffect(() => {
    if (!examSitting || !examSkill) return;
    const flush = () => {
      const p = pending.current;
      if (!p) return;
      pending.current = null;
      void actions.saveProgress(examSitting, examSkill, p).catch(() => {});
    };
    const id = setInterval(flush, 30_000);
    // One last save when the section ends or the tab goes away.
    window.addEventListener("pagehide", flush);
    return () => {
      clearInterval(id);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [examSitting, examSkill, actions]);

  /* ---------------- render ---------------- */
  if (stage.name === "login") {
    if (loginStuck) {
      return (
        <CentreNotice
          title="Nearly there"
          text="You're logged in, but this computer couldn't read it back. Try again, and tell the desk if it keeps happening."
          actionLabel="Try again"
          onAction={() => {
            setLoginStuck(false);
            void finishLogin();
          }}
        />
      );
    }
    return <CentreLogin actions={actions} onDone={() => void finishLogin()} />;
  }

  if (stage.name === "choose") {
    // Never expected: every way into this stage sets the student first.
    // It is here because a screen that renders nothing is the one failure
    // a candidate alone at a machine cannot do anything about.
    if (!student) {
      return (
        <CentreNotice
          title="Something went wrong"
          text="This computer lost track of who is signed in. Log in again, and tell the desk if it keeps happening."
          actionLabel="Log in again"
          onAction={() => void endSession()}
        />
      );
    }
    return (
      <TicketsScreen
        firstName={student.firstName}
        tickets={tickets}
        busy={starting}
        error={startError}
        onStart={(id) => void start(id)}
        onRefresh={() => void refreshTickets()}
        onLogout={() => void endSession()}
      />
    );
  }

  if (stage.name === "finished") {
    return <FinishedScreen username={student?.username ?? null} tookWriting={stage.tookWriting} onNext={() => void endSession()} />;
  }

  if (stage.name === "exam") {
    const skill = stage.sections[stage.at];
    const paper = stage.papers[skill];
    // Only the section we actually resumed into carries saved work; moving
    // on to the next section of a full mock starts clean.
    const resumed = stage.resumed && stage.resumed.skill === skill ? stage.resumed : null;
    // Only the server copy here. Reading localStorage during render would
    // make the server and the browser disagree about the first paint, which
    // React reports as a hydration failure; the browser's copy is applied
    // after mount instead, as catchUp.
    const saved = resumed ? resumed.progress : null;
    const next = () => {
      if (stage.at + 1 < stage.sections.length) setStage({ ...stage, at: stage.at + 1 });
      else setStage({ name: "finished", tookWriting: stage.sections.includes("writing") });
    };
    if (!paper) {
      return (
        <CentreNotice
          title="No test available"
          text={`There is no ${skill} test in use right now. Tell the desk.`}
          actionLabel="Log out"
          onAction={() => void endSession()}
        />
      );
    }
    // key = section, so each runner starts fresh.
    if (skill === "listening" || skill === "reading") {
      return (
        <PaperRunner
          key={skill}
          paper={paper}
          candidate={student?.firstName}
          totalSeconds={resumed ? resumed.totalSeconds : limits[skill]}
          resume={
            resumed
              ? {
                  secondsLeft: resumed.secondsLeft,
                  expired: resumed.expired,
                  sheet: saved?.sheet ?? {},
                  plays: saved?.plays ?? {},
                  partIndex: saved?.partIndex ?? 0,
                }
              : undefined
          }
          catchUp={
            resumed && catchUp
              ? { sheet: catchUp.sheet ?? {}, plays: catchUp.plays ?? {}, partIndex: catchUp.partIndex ?? 0 }
              : null
          }
          onProgress={onProgress}
          centre={{
            onExpired: async () => {
              await actions.handInExpired(stage.sittingId, skill);
              next();
            },
            onFinish: async (r: CentreFinish) => {
              await actions.finishCounted(stage.sittingId, skill, { correct: r.correct, total: r.total, answers: r.sheet as Record<string, string> });
              next();
            },
          }}
        />
      );
    }
    if (skill === "writing") {
      return (
        <WritingOnPaper
          key={skill}
          paper={paper}
          candidate={student?.firstName}
          resume={resumed ? { secondsLeft: resumed.secondsLeft, expired: resumed.expired } : undefined}
          onExpired={async () => {
            await actions.handInExpired(stage.sittingId, skill);
            next();
          }}
          onFinish={async () => {
            await actions.finishWriting(stage.sittingId);
            next();
          }}
        />
      );
    }
    return (
      <SpeakingCentre
        key={skill}
        paper={paper}
        candidate={student?.firstName}
        resume={resumed ? { recorded: saved?.recorded ?? [], expired: resumed.expired } : undefined}
        onProgress={onProgress}
        uploadPart={async (part, audio, seconds) => {
          const form = new FormData();
          form.set("sittingId", stage.sittingId);
          form.set("part", String(part));
          form.set("seconds", String(seconds));
          form.set("audio", audio, `part-${part}`);
          await actions.uploadRecording(form);
        }}
        onFinish={async () => {
          await actions.finishSpeaking(stage.sittingId);
          next();
        }}
      />
    );
  }

  // Every stage above returns, so this is unreachable — but "unreachable"
  // is exactly what the blank screen was before anyone went looking for
  // it. A stage nobody wrote a screen for gets words and a button.
  return (
    <CentreNotice
      title="Something went wrong"
      text="This computer got into a state it doesn't have a screen for. Log in again, and tell the desk."
      actionLabel="Log in again"
      onAction={() => void endSession()}
    />
  );
}
