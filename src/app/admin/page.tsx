import { redirect } from "next/navigation";

/**
 * The super admin's three areas each have their own path, so /admin is only
 * a door. It opens on Papers because that is the only one built; it becomes
 * Sittings at step 5 of docs/centre-build.md, which is the real home screen.
 */
export default function AdminHome() {
  redirect("/admin/papers");
}
