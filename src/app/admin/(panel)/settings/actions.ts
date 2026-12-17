"use server";

import { revalidatePath } from "next/cache";
import type { Settings } from "@/components/admin/SettingsView";
import { record } from "@/lib/admin/audit";
import { requireSuperAdmin } from "@/lib/admin/auth";
import { saveSettings } from "@/lib/booking/settings";

/**
 * Store what the owner typed.
 *
 * Checked again in saveSettings, not here: the screen checks, this action
 * is one POST away from anybody signed in as the owner, and a price of
 * zero or a bent time would be live for everybody.
 */
export async function save(settings: Settings): Promise<void> {
  const staff = await requireSuperAdmin();
  const stored = await saveSettings(settings);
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
}
