"use server";

import { requireSuperAdmin } from "@/lib/admin/auth";
import { importPaperText, type ImportResult } from "@/lib/import/paper";
import { revalidatePath } from "next/cache";

/** The same text, the same parser, the same validator as POST /api/import. */
export async function importPaper(text: string): Promise<ImportResult> {
  await requireSuperAdmin();
  if (text.trim() === "") {
    return { ok: false, stage: "parse", problems: [{ level: "error", where: "Paper", message: "Nothing to import." }] };
  }
  const result = await importPaperText(text);
  if (result.ok) revalidatePath("/admin/papers");
  return result;
}
