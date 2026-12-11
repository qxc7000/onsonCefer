import { redirect } from "next/navigation";
import { currentStaff } from "@/lib/admin/auth";
import { homeFor } from "@/lib/admin/roles";

/** /admin is a door. Which room it opens on depends on who you are. */
export default async function AdminHome() {
  const staff = await currentStaff();
  redirect(staff ? homeFor(staff.role) : "/admin/login?next=/admin");
}
