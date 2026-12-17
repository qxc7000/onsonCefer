// Super admin area: Sittings, Papers, Teachers share this sidebar.
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { currentStaff } from "@/lib/admin/auth";
import { homeFor } from "@/lib/admin/roles";
import { awaitingWritingUpload } from "@/lib/admin/sittings";
import { prisma } from "@/lib/db/client";
import { logout } from "../_actions";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const staff = await currentStaff();
  if (!staff) redirect("/admin/login?next=/admin/sittings");
  // A teacher who reaches this goes to their own queue. The middleware has
  // already turned them away; this is the server saying so again.
  if (staff.role !== "SUPERADMIN") redirect(homeFor(staff.role));

  return (
    <AdminShell
      userName={staff.name}
      photosNeeded={await awaitingWritingUpload()}
      toCheck={await prisma.booking.count({ where: { status: "CHECKING" } })}
      logoutAction={logout}
    >
      {children}
    </AdminShell>
  );
}
