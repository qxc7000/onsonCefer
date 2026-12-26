import { notFound, redirect } from "next/navigation";
import { OnlineRunner } from "@/components/online/OnlineRunner";
import { currentStudentId } from "@/lib/auth/web-session";
import { catalogItem } from "@/lib/booking/catalog";
import { onlineSections } from "@/lib/booking/mine";
import { uploadWindowSeconds } from "@/lib/centre/progress";
import { getSettings } from "@/lib/booking/settings";
import {
  beginSection,
  finishCounted,
  finishSpeaking,
  finishWriting,
  handInExpired,
  saveProgress,
  uploadRecording,
  uploadWriting,
} from "./actions";

export const dynamic = "force-dynamic";

/**
 * Sitting an online test.
 *
 * It refuses without a started attempt: opening this address directly
 * begins nothing and spends no booking. Only Start does that.
 */
export default async function SitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const studentId = await currentStudentId();
  if (!studentId) redirect(`/login?next=${encodeURIComponent(`/tests/${id}/sit`)}`);

  const settings = await getSettings();
  const item = await catalogItem(settings, id);
  if (!item) notFound();

  const attempt = await onlineSections(studentId, item);
  if (!attempt) redirect(`/tests/${id}/start`);
  if (attempt.sections.length === 0) redirect(`/tests/${id}`);

  return (
    <OnlineRunner
      sittingId={attempt.sittingId}
      sections={attempt.sections}
      candidate={attempt.candidate}
      uploadSeconds={uploadWindowSeconds()}
      actions={{
        beginSection,
        saveProgress,
        finishCounted,
        finishWriting,
        uploadRecording,
        finishSpeaking,
        handInExpired,
        uploadWriting,
      }}
    />
  );
}
