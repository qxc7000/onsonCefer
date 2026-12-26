"use server";

import { revalidatePath } from "next/cache";
import type { Settings } from "@/components/admin/SettingsView";
import { record } from "@/lib/admin/audit";
import { requireSuperAdmin } from "@/lib/admin/auth";
import { getSettings, saveSettings } from "@/lib/booking/settings";
import { SettingsInvalid } from "@/lib/booking/settings-rules";
import { failed, ok, type ActionResult } from "@/lib/admin/result";

/**
 * Store what the owner typed.
 *
 * Checked again in saveSettings, not here: the screen checks, this action
 * is one POST away from anybody signed in as the owner, and a price of
 * zero or a bent time would be live for everybody.
 */
export async function save(settings: Settings): Promise<ActionResult> {
  const staff = await requireSuperAdmin();
  // botPicturesDone belongs to the setup checklist on /admin, not to this
  // screen, so it is carried over rather than saved as false every time.
  const current = await getSettings();
  // "Seats must be between 1 and 50" is a sentence for the owner to read.
  // Thrown, a production build would have replaced it with "An error
  // occurred in the Server Components render".
  let stored;
  try {
    stored = await saveSettings({ ...settings, botPicturesDone: current.botPicturesDone });
  } catch (error) {
    if (error instanceof SettingsInvalid) return failed(error.message);
    throw error;
  }
  await record({
    userId: staff.id,
    action: "settings.save",
    entity: "Setting",
    entityId: "settings",
    // The card number is not written to the audit log.
    after: { prices: stored.prices, seatsPerTime: stored.seatsPerTime, days: stored.week.filter((d) => d.length).length },
  });
  revalidatePath("/admin/settings");
  revalidatePath("/book");
  revalidatePath("/");
  return ok();
}
