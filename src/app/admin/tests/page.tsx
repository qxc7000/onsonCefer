import { redirect } from "next/navigation";
import { ALL_EXAMS } from "@/lib/exam/spec";

/** The sidebar's Tests item lands on the first exam rather than a stub page. */
export default function TestsIndex() {
  redirect(`/admin/tests/${ALL_EXAMS[0].id}`);
}
