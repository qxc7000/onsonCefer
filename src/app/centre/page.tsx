// The centre PCs open this page and leave it open all day.
import { cookies } from "next/headers";
import { CentreFlow } from "@/components/centre/CentreFlow";
import { sectionsInUse } from "@/lib/centre/papers";
import { readStudentToken, studentCookie } from "@/lib/centre/session";
import { MULTILEVEL } from "@/lib/exam/spec";
import {
  finishCounted,
  finishSpeaking,
  finishWriting,
  pollLogin,
  startLogin,
  startSitting,
  studentLogout,
  uploadRecording,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function CentrePage() {
  const inUse = await sectionsInUse();
  // Set when the PC already has a student session — after a reload, say, so
  // a candidate mid-sitting is not thrown back to the QR code.
  const store = await cookies();
  const session = await readStudentToken(store.get(studentCookie.name)?.value);
  const initialStudent = session
    ? { firstName: session.firstName, username: session.username }
    : null;

  const minutes = (skill: "listening" | "reading" | "writing" | "speaking") => {
    const s = MULTILEVEL.sections.find((x) => x.id === skill)!;
    const m = Math.round(s.seconds / 60);
    return s.transferSeconds ? `${m} min + ${Math.round(s.transferSeconds / 60)} to transfer` : skill === "writing" ? `${m} min · on paper` : `${m} minutes`;
  };
  const opt = (skill: "listening" | "reading" | "writing" | "speaking") => ({
    name: MULTILEVEL.sections.find((x) => x.id === skill)!.name,
    minutes: minutes(skill),
    available: inUse[skill],
  });

  return (
    <CentreFlow
      sectionOptions={{ listening: opt("listening"), reading: opt("reading"), writing: opt("writing"), speaking: opt("speaking") }}
      initialStudent={initialStudent}
      actions={{ startLogin, pollLogin, startSitting, finishCounted, finishWriting, uploadRecording, finishSpeaking, logout: studentLogout }}
    />
  );
}
