import { SettingsView, type Settings } from "@/components/admin/SettingsView";
import { getSettings, missingSetup } from "@/lib/booking/settings";
import { save } from "./actions";

export const dynamic = "force-dynamic";

/**
 * Prices, the card, the centre's week.
 *
 * The week is seeded empty, and the banner says so until it is filled in:
 * until there are opening hours, nobody can book a seat at the centre.
 */
export default async function SettingsPage() {
  const settings = await getSettings();
  const todo = missingSetup(settings);

  return (
    <>
      {todo.length > 0 ? (
        <div className="mb-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-inset ring-red-600/20">
          <b className="font-semibold">Not ready for bookings yet.</b> Still to fill in: {todo.join(", ")}.
        </div>
      ) : null}
      <SettingsView initial={settings as Settings} save={save} />
    </>
  );
}
