import type { Metadata } from "next";
import { Library } from "@/components/admin/Library";
import { AdminTheme } from "@/app/admin/AdminTheme";
import { listAllPapers } from "@/lib/db/admin";
import { toRow } from "@/lib/admin/library";

export const metadata: Metadata = { title: "onsonCefer admin" };
export const dynamic = "force-dynamic";

/**
 * The home screen: every paper, one line each.
 *
 * There is no dashboard. A count of how many drafts exist is not work you
 * can do, and the list says it anyway.
 */
export default async function LibraryPage() {
  const rows = (await listAllPapers())
    .map(toRow)
    .filter((row): row is NonNullable<typeof row> => row !== null);

  return (
    <div className="min-h-screen bg-background">
      <AdminTheme />
      <Library rows={rows} />
    </div>
  );
}
