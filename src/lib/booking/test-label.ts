import { DICTS, type Lang } from "@/lib/i18n/dict";
import { mockNameOf } from "@/lib/exam/mock-name";

/**
 * What a test is called, everywhere a student can read it.
 *
 * There were five namings before this. The bot's booking steps said
 * "🎧 Listening · Mock 1"; its confirmation said "Mock 1 — Listening",
 * which is the owner's paper title and belongs in the admin; a full mock
 * in the same message said "🧩 Full mock" with no mock name at all; the
 * expiry job said "Full mock" in English whatever the student had
 * chosen; and the centre tickets said the paper title again.
 *
 * One function, so a student reads one name for the thing they paid for.
 * No emoji: the emoji belongs to the line of the message it sits on.
 *
 * The admin chat calls this with `"en"` — it is the owner reading, not a
 * student, and an Uzbek test name inside an English sentence was one of
 * the things that made the alert hard to scan.
 */

export type LabelKind = "FULL" | "LISTENING" | "READING" | "WRITING" | "SPEAKING";

export function testLabel(lang: Lang, kind: LabelKind, mockName?: string | null): string {
  const words = DICTS[lang].kind;
  const section = words[kind.toLowerCase() as "full"];
  const mock = mockName?.trim();
  return mock ? `${section} · ${mock}` : section;
}

/** The same, from a booking row and its paper. */
export function labelOfBooking(
  lang: Lang,
  booking: { kind: string; paper?: { mockName?: string | null; title: string } | null },
): string {
  const mock = booking.paper ? mockNameOf(booking.paper) : null;
  return testLabel(lang, booking.kind as LabelKind, mock);
}
