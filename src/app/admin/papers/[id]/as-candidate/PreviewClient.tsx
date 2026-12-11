"use client";

import { SpeakingCentre } from "@/components/centre/SpeakingCentre";
import { WritingOnPaper } from "@/components/centre/WritingOnPaper";
import type { ReadingPaper } from "@/lib/exam/types";

/**
 * The Writing and Speaking previews.
 *
 * This wrapper exists for one reason: the page is a Server Component, and a
 * server component cannot hand a function to a client one. The preview needs
 * to pass handlers that deliberately do nothing — a preview stores no
 * answers and no recordings — so the no-ops are declared here, on the client,
 * instead.
 */
export function WritingPreview({ paper }: { paper: ReadingPaper }) {
  return <WritingOnPaper paper={paper} onFinish={() => {}} />;
}

export function SpeakingPreview({ paper }: { paper: ReadingPaper }) {
  // Records so the author can hear their own timings, and keeps nothing.
  return (
    <SpeakingCentre paper={paper} uploadPart={async () => {}} onFinish={() => {}} />
  );
}
