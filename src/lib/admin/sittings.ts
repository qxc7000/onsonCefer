/**
 * Sittings. Almost nothing lives here yet: the Sitting model arrives with
 * step 5 of docs/centre-build.md.
 */

/**
 * How many sittings still need their Writing photos uploaded — the amber
 * count beside Sittings in the sidebar.
 *
 * Zero until there are sittings to count. Kept as a function rather than a
 * literal so the sidebar is already wired to the real thing, and step 5
 * changes one body instead of hunting for call sites.
 */
export async function awaitingWritingUpload(): Promise<number> {
  return 0;
}
