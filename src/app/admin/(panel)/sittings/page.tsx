import { SittingsView } from "@/components/admin/SittingsView";
import { recentSittings, teacherNames } from "@/lib/admin/sittings";
import { reopenSection, removePage, reorderPages, resendResult, sendWriting, uploadPages } from "../../_actions";

export const dynamic = "force-dynamic";

export default async function SittingsPage() {
  const [sittings, names] = await Promise.all([recentSittings(), teacherNames()]);

  return (
    <SittingsView
      sittings={sittings}
      teacherNames={names}
      actions={{ uploadPages, removePage, reorderPages, sendWriting, reopenSection, resendResult }}
    />
  );
}
