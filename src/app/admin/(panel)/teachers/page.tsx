import { TeachersView } from "@/components/admin/TeachersView";
import { teacherSlots } from "@/lib/admin/sittings";
import { resetTeacherPassword, saveTeacher } from "../../_actions";

export const dynamic = "force-dynamic";

export default async function TeachersPage() {
  return (
    <TeachersView
      teachers={await teacherSlots()}
      actions={{ saveTeacher, resetPassword: resetTeacherPassword }}
      markingHref={{ W: "/admin/mark/writing", S: "/admin/mark/speaking" }}
    />
  );
}
