import { currentStaff } from "@/lib/admin/auth";
import { readScreenshot, contentTypeOf } from "@/lib/booking/screenshots";
import { prisma } from "@/lib/db/client";

/**
 * A payment screenshot, for the owner's eyes.
 *
 * Checked here rather than relying on the middleware alone, and never
 * cached: a picture of somebody's banking app must not sit in a proxy, a
 * browser cache, or anywhere a back button can reach it after a logout.
 *
 * It answers 404 rather than 403 to anyone else. There is nothing to be
 * learned from us confirming that a given booking has a screenshot.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await currentStaff();
  if (!staff || staff.role !== "SUPERADMIN") return new Response("Not found", { status: 404 });

  const { id } = await params;
  const booking = await prisma.booking.findUnique({
    where: { id },
    select: { screenshotPath: true },
  });
  if (!booking?.screenshotPath) return new Response("Not found", { status: 404 });

  const bytes = await readScreenshot(booking.screenshotPath);
  if (!bytes) return new Response("Not found", { status: 404 });

  return new Response(bytes as BodyInit, {
    headers: {
      "content-type": contentTypeOf(booking.screenshotPath),
      "cache-control": "no-store, private",
      // Not something to be framed or sniffed into something else.
      "content-disposition": "inline",
      "x-content-type-options": "nosniff",
    },
  });
}
