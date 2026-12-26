/**
 * One name for a student, everywhere in the panel.
 *
 * Bookings showed the name they typed when booking; Sittings showed the
 * one Telegram knows them by. Then Sittings asked the owner to "check
 * the name on the paper matches" — using the one the student never
 * wrote down.
 *
 * The booking name wins, because it is the name they put on the paper.
 * The Telegram name goes underneath, where it helps the owner find the
 * right chat.
 */

export type NameParts = {
  /** What they typed when booking, if they have booked. */
  fullName?: string | null;
  /** What Telegram calls them. */
  firstName?: string | null;
  lastName?: string | null;
  username?: string | null;
};

export function studentName(who: NameParts): { name: string; second: string | null } {
  const booked = who.fullName?.trim();
  const telegram = [who.firstName, who.lastName].map((p) => p?.trim()).filter(Boolean).join(" ");
  const handle = who.username?.trim() ? `@${who.username.trim()}` : null;

  if (booked) {
    // Only worth a second line when it says something new.
    const second = telegram && telegram !== booked ? [telegram, handle].filter(Boolean).join(" · ") : handle;
    return { name: booked, second: second || null };
  }
  if (telegram) return { name: telegram, second: handle };
  return { name: handle ?? "—", second: null };
}
