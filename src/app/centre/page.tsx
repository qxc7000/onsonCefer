// The centre PCs open this page and leave it open all day.
import { cookies } from "next/headers";
import { CentreFlow } from "@/components/centre/CentreFlow";
import { limitSeconds } from "@/lib/centre/progress";
import { resumeFor } from "@/lib/centre/resume";
import { readStudentToken, studentCookie } from "@/lib/centre/session";
import {
  beginSection,
  finishCounted,
  finishSpeaking,
  finishWriting,
  handInExpired,
  myTickets,
  pollLogin,
  saveProgress,
  startLogin,
  startTicket,
  studentLogout,
  touchSession,
  whoami,
  uploadRecording,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function CentrePage() {
  // Set when the PC already has a student session — after a reload, say, so
  // a candidate mid-sitting is not thrown back to the QR code.
  const store = await cookies();
  const session = await readStudentToken(store.get(studentCookie.name)?.value);
  const initialStudent = session
    ? { firstName: session.firstName, username: session.username }
    : null;

  // An attempt already under way on this PC. Read on every load, so a
  // reload, a crash or a closed tab drops the candidate straight back into
  // the section they were sitting rather than at the choose screen.
  const resume = session ? await resumeFor(session.studentId) : null;

  // What they have paid for. Read on every load, so a cash payment the
  // desk marked a moment ago is already here when the screen draws.
  const tickets = session ? await myTickets() : [];

  // The clock each section is given, read here because only the server may
  // read DEV_TIME_SCALE. The browser spends this budget; it never works one
  // out of its own.
  const limits = {
    listening: limitSeconds("listening"),
    reading: limitSeconds("reading"),
    writing: limitSeconds("writing"),
    speaking: limitSeconds("speaking"),
  };

  return (
    <CentreFlow
      limits={limits}
      initialTickets={tickets}
      initialStudent={initialStudent}
      resume={resume}
      actions={{ startLogin, pollLogin, myTickets, startTicket, beginSection, saveProgress, touchSession, handInExpired, finishCounted, finishWriting, uploadRecording, finishSpeaking, whoami, logout: studentLogout }}
    />
  );
}
