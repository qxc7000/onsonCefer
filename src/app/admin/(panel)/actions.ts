"use server";

import { revalidatePath } from "next/cache";
import { record } from "@/lib/admin/audit";
import { requireSuperAdmin } from "@/lib/admin/auth";
import { getSettings, saveSettings } from "@/lib/booking/settings";

/**
 * The owner says they have set the bot's two pictures in @BotFather.
 *
 * It is the one item on the setup checklist nothing can verify: Telegram
 * neither hands a bot's userpic out through the API nor accepts one, so
 * the alternative to taking the owner's word is leaving an item that can
 * never be ticked.
 */
export async function markBotPicturesDone(): Promise<void> {
  const staff = await requireSuperAdmin();
  const settings = await getSettings();
  await saveSettings({ ...settings, botPicturesDone: true });
  await record({
    userId: staff.id,
    action: "settings.bot-pictures",
    entity: "Setting",
    entityId: "settings",
    after: { botPicturesDone: true },
  });
  revalidatePath("/admin");
}
