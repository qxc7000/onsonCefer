import { redirect } from "next/navigation";

/** The list of papers is the library now. */
export default function Moved() {
  redirect("/admin");
}
