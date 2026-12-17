import { TeachersView } from "@/components/admin/TeachersView";
import { teacherSlots } from "@/lib/admin/sittings";
import { resetTeacherPassword, saveTeacher } from "../../../_actions";

export const dynamic = "force-dynamic";

/**
 * The older teacher accounts: a login and a password rather than Telegram.
 *
 * Kept because they still work and people still use them. New teachers
 * are made on /admin/teachers, from somebody's Telegram account.
 */
export default async function StaffTeachersPage() {
  return (
    <TeachersView
      teachers={await teacherSlots()}
      actions={{ saveTeacher, resetPassword: resetTeacherPassword }}
      markingHref={{ W: "/admin/mark/writing", S: "/admin/mark/speaking" }}
    />
  );
}
