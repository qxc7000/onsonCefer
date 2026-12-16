"use client";
// The whole candidate journey on a centre PC:
// Telegram QR → choose mock → each section in order → finished → back to QR.
// Every server call comes in as a prop, so this file never touches the database.
import { useCallback, useEffect, useRef, useState } from "react";
import { PaperRunner, type CentreFinish } from "@/components/PaperRunner";
import { CENTRE_ORDER, ChooseMock, FinishedScreen, LoginScreen, type CentreSkill, type MockChoice } from "./CentreScreens";
import { SpeakingCentre } from "./SpeakingCentre";
import { WritingOnPaper } from "./WritingOnPaper";
import type { ReadingPaper } from "@/lib/exam/types";

export type CentreStudent = { firstName: string; username: string | null };

export type CentreActions = {
  /** Make a one-time login token. Throw Error("not-configured") when the bot has no token. */
  startLogin: () => Promise<{ token: string; url: string; expiresAt: number }>;
  /** Ask whether the token was confirmed in Telegram. On "confirmed" the server has set the session cookie. */
  pollLogin: (token: string) => Promise<{ status: "pending" | "expired" } | { status: "confirmed"; student: CentreStudent }>;
  /** Create the sitting with the "In use" paper for each chosen section. */
  startSitting: (sections: CentreSkill[]) => Promise<{ sittingId: string; papers: Partial<Record<CentreSkill, ReadingPaper>> }>;
  /** Listening / Reading done: store the count. */
  finishCounted: (sittingId: string, section: "listening" | "reading", result: { correct: number; total: number; answers: Record<string, string> }) => Promise<void>;
  /** Writing done on paper: section becomes AWAITING_UPLOAD. */
  finishWriting: (sittingId: string) => Promise<void>;
  /** One Speaking recording. FormData fields: sittingId, part, seconds, audio (Blob). */
  uploadRecording: (form: FormData) => Promise<void>;
  /** All 8 stored: section becomes MARKING. */
  finishSpeaking: (sittingId: string) => Promise<void>;
  /** End the student session (clear the cookie). */
  logout: () => Promise<void>;
};

type Stage =
  | { name: "login" }
  | { name: "choose" }
  | { name: "exam"; sittingId: string; sections: CentreSkill[]; papers: Partial<Record<CentreSkill, ReadingPaper>>; at: number }
  | { name: "finished"; tookWriting: boolean };

export function CentreFlow({
  sectionOptions,
  initialStudent,
  actions,
}: {
  /** Per section: display name, time text, and whether a paper is "In use". From spec.ts + the database. */
  sectionOptions: Record<CentreSkill, { name: string; minutes: string; available: boolean }>;
  /** Set when the PC already has a student session (e.g. after a reload). */
  initialStudent: CentreStudent | null;
  actions: CentreActions;
}) {
  const [student, setStudent] = useState<CentreStudent | null>(initialStudent);
  const [stage, setStage] = useState<Stage>(initialStudent ? { name: "choose" } : { name: "login" });

  /* ---------------- login: make a token, poll every 2s, refresh on expiry ---------------- */
  const [qr, setQr] = useState<{ token: string; url: string; expiresAt: number } | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);

  const newToken = useCallback(async () => {
    setQr(null);
    setLoginError(null);
    try {
      setQr(await actions.startLogin());
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      setLoginError(m === "not-configured" ? "not-configured" : "Couldn't make a login code.");
    }
  }, [actions]);

  useEffect(() => {
    // Fetching a login token when the QR screen appears. newToken clears the
    // old code first, which is the setState the rule objects to; the work it
    // is really doing is the request that follows.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (stage.name === "login") void newToken();
  }, [stage.name, newToken]);

  useEffect(() => {
    if (stage.name !== "login" || !qr) return;
    let stop = false;
    const id = setInterval(async () => {
      if (Date.now() > qr.expiresAt) return; // the screen offers "New code"
      try {
        const r = await actions.pollLogin(qr.token);
        if (stop) return;
        if (r.status === "confirmed") {
          setStudent(r.student);
          setStage({ name: "choose" });
        }
      } catch {
        /* keep polling; a dropped request is not a failure */
      }
    }, 2000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [stage.name, qr, actions]);

  /* ---------------- choose → start sitting ---------------- */
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const start = async (choice: MockChoice) => {
    const sections = choice === "full" ? CENTRE_ORDER : [choice];
    setStarting(true);
    setStartError(null);
    try {
      const r = await actions.startSitting(sections);
      setStage({ name: "exam", sittingId: r.sittingId, sections, papers: r.papers, at: 0 });
    } catch (e) {
      setStartError(e instanceof Error ? e.message : "Couldn't start. Tell the desk.");
    } finally {
      setStarting(false);
    }
  };

  /* ---------------- end of the session ---------------- */
  const loggingOut = useRef(false);
  const endSession = useCallback(async () => {
    if (loggingOut.current) return;
    loggingOut.current = true;
    try {
      await actions.logout();
    } finally {
      loggingOut.current = false;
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

  /* ---------------- render ---------------- */
  if (stage.name === "login") return <LoginScreen qr={qr} error={loginError} onRefresh={() => void newToken()} />;

  if (stage.name === "choose" && student) {
    return (
      <ChooseMock
        firstName={student.firstName}
        options={sectionOptions}
        busy={starting}
        error={startError}
        onStart={(c) => void start(c)}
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
    const next = () => {
      if (stage.at + 1 < stage.sections.length) setStage({ ...stage, at: stage.at + 1 });
      else setStage({ name: "finished", tookWriting: stage.sections.includes("writing") });
    };
    if (!paper) {
      return <LoginScreen qr={null} error={`No ${skill} test is in use. Tell the desk.`} onRefresh={() => void endSession()} />;
    }
    // key = section, so each runner starts fresh.
    if (skill === "listening" || skill === "reading") {
      return (
        <PaperRunner
          key={skill}
          paper={paper}
          candidate={student?.firstName}
          centre={{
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

  return null;
}
