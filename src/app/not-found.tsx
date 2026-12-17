import Link from "next/link";
import { StatusPage } from "@/components/site/StatusPage";
import { buttonClass } from "@/components/ui/button-styles";
import { getT } from "@/lib/i18n/server";

export default async function NotFound() {
  const t = await getT();
  return (
    <StatusPage code="404" title={t.site.error.notFound} text={t.site.error.notFoundBody}>
      <Link href="/" className={buttonClass("primary", "md")}>
        {t.common.home}
      </Link>
      <Link href="/book" className={buttonClass("outline", "md")}>
        {t.nav.book}
      </Link>
    </StatusPage>
  );
}
