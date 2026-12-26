import type { SectionProgress } from "./progress";

/**
 * The browser's own copy of an attempt in progress.
 *
 * Two copies are kept because they fail differently: this one survives a
 * reload or a browser crash and is written on every keystroke, while the
 * server copy survives the whole machine dying but is only written every
 * thirty seconds. On resume the newer of the two wins (`newest`).
 *
 * It lives here, rather than inside one of the two runners, because both
 * the centre PC and a student at home need it and a second copy of this
 * would be a bug waiting to happen: the online runner went without it for
 * a while, and a reload there cost every answer since the section began.
 *
 * The cache below is module-level rather than a ref because
 * `useSyncExternalStore`'s getSnapshot must return the same object until
 * the stored value really changes, or React re-renders for ever.
 */

export const progressKey = (sittingId: string, skill: string) => `cefermock:${sittingId}:${skill}`;

let cache: { key: string; raw: string | null; value: SectionProgress | null } | null = null;

/** Nothing to subscribe to: the value only changes when this tab writes it. */
export const noSubscribe = () => () => {};

/** What this browser has stored for a section, or null. */
export function localSnapshot(sittingId: string, skill: string): SectionProgress | null {
  const key = progressKey(sittingId, skill);
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    raw = null;
  }
  if (!cache || cache.key !== key || cache.raw !== raw) {
    let value: SectionProgress | null = null;
    try {
      value = raw ? (JSON.parse(raw) as SectionProgress) : null;
    } catch {
      value = null;
    }
    cache = { key, raw, value };
  }
  return cache.value;
}

/** Keep this browser's copy. Failing is allowed: the server copy still covers them. */
export function writeLocal(sittingId: string, skill: string, progress: SectionProgress): void {
  try {
    window.localStorage.setItem(progressKey(sittingId, skill), JSON.stringify(progress));
  } catch {
    // Out of space, or storage disabled.
  }
}

/** Forget a section once it is handed in, so old attempts do not pile up. */
export function clearLocal(sittingId: string, skill: string): void {
  try {
    window.localStorage.removeItem(progressKey(sittingId, skill));
  } catch {
    // Nothing to do; it expires with the browser.
  }
}
