import type { Metadata } from "next";
import { ImportPaper } from "@/components/admin/ImportPaper";
import { importPaper } from "./actions";

export const metadata: Metadata = { title: "Import a paper — CeferMock" };
export const dynamic = "force-dynamic";

/**
 * Paste a whole paper in.
 *
 * The API has taken text since the beginning, but only with a bearer
 * token and a terminal — which is no use to the person who actually
 * writes the papers. This is the same text, the same parser and the same
 * validator, with somewhere to paste it.
 */
export default function ImportPage() {
  return <ImportPaper onImport={importPaper} />;
}
