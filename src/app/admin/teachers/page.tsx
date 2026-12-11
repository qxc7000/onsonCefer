import type { Metadata } from "next";
import { allStaff } from "@/lib/admin/users";

export const metadata: Metadata = { title: "Teachers — onsonCefer" };
export const dynamic = "force-dynamic";

/**
 * Not built. Step 7 of docs/centre-build.md builds the two cards, Change
 * teacher and Reset password.
 *
 * It lists the accounts that exist meanwhile, because the accounts are real
 * — step 3 made them — and showing them is honest where an empty screen
 * would suggest there are none.
 */
export default async function TeachersPage() {
  const staff = await allStaff();

  return (
    <div className="lib">
      <div className="ph">
        <h1>Teachers</h1>
      </div>
      <p className="muted">
        Not built yet. Adding, replacing and resetting a teacher is step 7 of
        the build. These accounts already exist:
      </p>
      <ul className="muted" style={{ marginTop: 12 }}>
        {staff.map((user) => (
          <li key={user.id}>
            {user.name} · {user.login} · {user.role.toLowerCase().replace("_", " ")}
            {user.active ? "" : " · deactivated"}
          </li>
        ))}
      </ul>
    </div>
  );
}
