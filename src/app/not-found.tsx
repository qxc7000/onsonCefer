import Link from "next/link";
import { StatusPage } from "@/components/site/StatusPage";
import { buttonClass } from "@/components/ui/button-styles";
import { currentSession } from "@/lib/admin/auth";
import { homeFor } from "@/lib/admin/roles";

/**
 * The second button knows who is reading it: a signed-in teacher gets their
 * own marking queue rather than a panel they would be bounced out of, the
 * same way /forbidden does it. Everyone else gets the staff door.
 */
export default async function NotFound() {
  const session = await currentSession();

  return (
    <StatusPage code="404" title="Page not found" text="This address doesn't exist, or the page has moved.">
      <Link href="/" className={buttonClass("primary", "md")}>
        Go to the home page
      </Link>
      <Link href={session ? homeFor(session.role) : "/admin"} className={buttonClass("outline", "md")}>
        {session ? "Back to your work" : "Staff panel"}
      </Link>
    </StatusPage>
  );
}
