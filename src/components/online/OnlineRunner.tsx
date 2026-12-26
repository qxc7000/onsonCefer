"use client";

// One online attempt, section by section, in exam order. The centre has
// CentreFlow; this is its smaller cousin for a student at home — same
// runners, same clocks, same saving, no QR screen and no next student.
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PaperRunner, type CentreFinish } from "@/components/PaperRunner";
import { SpeakingCentre } from "@/components/centre/SpeakingCentre";
import { HandingIn } from "@/components/exam/shell";
import { MobileNotice } from "./MobileNotice";
import { WritingAtHome } from "./WritingAtHome";
import type { SectionProgress } from "@/lib/centre/progress";
import type { ReadingPaper } from "@/lib/exam/types";
import type { SkillId } from "@/lib/exam/spec";
import { sectionAfter, sectionToShow } from "@/lib/online/sequence";

export type OnlineSection = {
  skill: SkillId;
  paper: ReadingPaper;
  /** Seconds left on the server's reckoning. */
  secondsLeft: number;
  /** The whole section on the server's reckoning, transfer window included. */
  totalSeconds: number;
  expired: boolean;
  progress: SectionProgress;
  state: "IN_PROGRESS" | "AWAITING_UPLOAD" | "MARKING" | "DONE";
};

export type OnlineActions = {
  beginSection: (sittingId: string, skill: SkillId) => Promise<void>;
  saveProgress: (sittingId: string, skill: SkillId, p: SectionProgress) => Promise<void>;
  finishCounted: (sittingId: string, skill: "listening" | "reading", r: { answers: Record<string, string> }) => Promise<void>;
  finishWriting: (sittingId: string) => Promise<void>;
  uploadRecording: (form: FormData) => Promise<void>;
  finishSpeaking: (sittingId: string) => Promise<void>;
  handInExpired: (sittingId: string, skill: SkillId) => Promise<void>;
  uploadWriting: (form: FormData) => Promise<void>;
};

export function OnlineRunner({
  sittingId,
  sections,
  candidate,
  uploadSeconds,
  actions,
}: {
  sittingId: string;
  /** Only the sections still to do, in exam order. */
  sections: OnlineSection[];
  candidate?: string;
  /** The photo window after Writing, as the server reckons it. */
  uploadSeconds: number;
  actions: OnlineActions;
}) {
  const router = useRouter();

  // Which section is being sat is held by skill, never by position. Every
  // server action re-renders this page, and the list it comes back with
  // holds only the sections still to do - so the one just handed in drops
  // out of it. A numeric index would then slide onto the section after the
  // right one, start its clock unseen, and in the end point past the end of
  // the list: a skipped paper and a screen that never moves. A skill keeps
  // its meaning while the list changes underneath it.
  const [want, setWant] = useState<SkillId | null>(null);
  const current = sectionToShow(sections, want);
  const skill = current?.skill ?? null;

  // Stamp the start of the section the first time it is entered. The server
  // ignores it if the clock is already running, so a reload cannot reset it.
  useEffect(() => {
    if (!skill) return;
    void actions.beginSection(sittingId, skill).catch(() => {});
  }, [sittingId, skill, actions]);

  // The browser's copy, written on every change, flushed every thirty
  // seconds. A crash costs at most those thirty seconds.
  const pending = useRef<SectionProgress | null>(null);
  const onProgress = useCallback((p: SectionProgress) => {
    pending.current = { ...p, savedAt: Date.now() };
  }, []);

  useEffect(() => {
    if (!skill) return;
    const flush = () => {
      const p = pending.current;
      if (!p) return;
      pending.current = null;
      void actions.saveProgress(sittingId, skill, p).catch(() => {});
    };
    const id = setInterval(flush, 30_000);
    window.addEventListener("pagehide", flush);
    return () => {
      clearInterval(id);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [sittingId, skill, actions]);

  const next = useCallback(() => {
    const after = sectionAfter(sections, skill);
    if (after) setWant(after.skill);
    // Everything done: back to the test page, which now says "being marked".
    else router.replace("/profile");
  }, [skill, sections, router]);

  // The list empties only once every section has been handed in. A fresh
  // visit is turned away by the page itself; a browser already sitting here
  // has to leave of its own accord, or it waits on a screen with nothing
  // left to show.
  useEffect(() => {
    if (sections.length === 0) router.replace("/profile");
  }, [sections.length, router]);

  if (!current) return <HandingIn title="…" />;

  const common = { key: current.skill, paper: current.paper, candidate };

  if (current.skill === "listening" || current.skill === "reading") {
    const counted = current.skill;
    return (
      <>
        <MobileNotice />
        <PaperRunner
          {...common}
          totalSeconds={current.totalSeconds}
          resume={{
            secondsLeft: current.secondsLeft,
            expired: current.expired,
            sheet: current.progress.sheet ?? {},
            plays: current.progress.plays ?? {},
            partIndex: current.progress.partIndex ?? 0,
          }}
          catchUp={null}
          onProgress={onProgress}
          centre={{
            onExpired: async () => {
              await actions.handInExpired(sittingId, counted);
              next();
            },
            onFinish: async (r: CentreFinish) => {
              await actions.finishCounted(sittingId, counted, { answers: r.sheet as Record<string, string> });
              next();
            },
          }}
        />
      </>
    );
  }

  if (current.skill === "writing") {
    return (
      <>
        <MobileNotice />
        <WritingAtHome
          {...common}
          uploadSeconds={uploadSeconds}
          resume={{ stage: current.state === "AWAITING_UPLOAD" ? "upload" : "write", secondsLeft: current.secondsLeft }}
          onTimeUp={async () => {
            await actions.finishWriting(sittingId);
          }}
          onUpload={async (files: File[]) => {
            const form = new FormData();
            form.set("sittingId", sittingId);
            for (const f of files) form.append("pages", f);
            await actions.uploadWriting(form);
            next();
          }}
        />
      </>
    );
  }

  return (
    <>
      <MobileNotice />
      <SpeakingCentre
        {...common}
        resume={{ recorded: current.progress.recorded ?? [], expired: current.expired }}
        onProgress={onProgress}
        uploadPart={async (part, audio, seconds) => {
          const form = new FormData();
          form.set("sittingId", sittingId);
          form.set("part", String(part));
          form.set("seconds", String(seconds));
          form.set("audio", audio, `part-${part}`);
          await actions.uploadRecording(form);
        }}
        onFinish={async () => {
          await actions.finishSpeaking(sittingId);
          next();
        }}
      />
    </>
  );
}
