import { redirect } from "next/navigation";

/** This screen is gone; its work happens in the library or the editor. */
export default function Moved() {
  redirect("/admin");
}
