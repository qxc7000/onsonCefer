// Teacher marking screen: /admin/mark/writing and /admin/mark/speaking. The current item is ?item=<id>.
import { notFound, redirect } from "next/navigation";
import { MarkingView } from "@/components/admin/MarkingView";
import type { Conversion, MarkPart, MarkingItem, QueueItem, RecentItem } from "@/components/admin/types";
import { currentStaff } from "@/lib/admin/auth";
import { canAccess } from "@/lib/admin/roles";
import { markConversion, markParts, markedRecently, markingItem, markingQueue } from "@/lib/admin/sittings";
import { logout, submitMarks } from "../../_actions";

export const dynamic = "force-dynamic";

export default async function MarkPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ item?: string }>;
}) {
  const { section: slug } = await params;
  const { item } = await searchParams;
  const section = slug === "writing" ? "W" : slug === "speaking" ? "S" : null;
  if (!section) notFound();

  const staff = await currentStaff();
  if (!staff) redirect(`/admin/login?next=/admin/mark/${slug}`);
  const area = section === "W" ? "writing-marking" : "speaking-marking";
  if (!canAccess(staff.role, area)) redirect("/forbidden");

  const [queue, recent] = await Promise.all([
    markingQueue(section),
    markedRecently(section, staff.id),
  ]);
  const currentId = item ?? queue[0]?.id;
  // Nothing below carries the candidate's name: markingItem never asks the
  // database for one, so there is none to leak.
  const current: MarkingItem | null = currentId ? await markingItem(section, currentId) : null;

  const parts: MarkPart[] = markParts(section);
  const conversion: Conversion = markConversion(section);
  const note = section === "W" && !conversion ? "The official Writing conversion to 75 isn't set yet." : undefined;

  return (
    <MarkingView
      section={section}
      teacherName={staff.name}
      queue={queue satisfies QueueItem[]}
      recent={recent satisfies RecentItem[]}
      current={current}
      parts={parts}
      conversion={conversion}
      note={note}
      onSubmit={submitMarks}
      logoutAction={logout}
    />
  );
}
