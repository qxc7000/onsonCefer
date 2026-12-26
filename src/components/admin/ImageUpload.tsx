"use client";

import { useRef, useState } from "react";
import { Camera, ImagePlus, Loader2 } from "lucide-react";
import { Button } from "./ui";

/**
 * Pick photos, shrink them in the browser, send them one at a time.
 *
 * Every upload in this app is a Server Action, and a phone camera photo
 * of a Writing page is 2–5 MB. Shrinking here means the owner's page
 * uploads in seconds on a phone connection instead of timing out, and
 * the teacher gets a picture that opens straight away.
 *
 * HEIC is refused by name: browsers cannot draw it, so it would reach
 * the teacher as a blank page. iPhones send JPEG from the file picker
 * unless the photo is shared as the original file.
 */

export const LONG_EDGE = 2000;
export const JPEG_QUALITY = 0.8;

/** A picture small enough to send, with its shape kept. */
export async function shrink(file: File, longEdge = LONG_EDGE, quality = JPEG_QUALITY): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, longEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return file;
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality),
  );
  if (!blob) return file;
  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  return new File([blob], name, { type: "image/jpeg" });
}

export function isHeic(file: File): boolean {
  return /heic|heif/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
}

export function ImageUpload({
  label,
  busyLabel = "Uploading…",
  multiple = true,
  onFiles,
  say,
  disabled,
}: {
  label: string;
  busyLabel?: string;
  multiple?: boolean;
  /** Called once per file, already shrunk. Throw or return false to stop. */
  onFiles: (files: File[]) => Promise<void>;
  say: (message: string, tone?: "ok" | "error") => void;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function pick(list: FileList | null) {
    if (!list || list.length === 0) return;
    const chosen = [...list];
    const heic = chosen.find(isHeic);
    if (heic) {
      say(`${heic.name} is a HEIC photo, which browsers cannot show. Export it as JPEG and upload that.`, "error");
      return;
    }
    setBusy(true);
    try {
      const ready: File[] = [];
      for (const file of chosen) {
        ready.push(file.type === "image/jpeg" || file.type === "image/png" ? await shrink(file) : file);
      }
      await onFiles(ready);
    } catch (error) {
      say(error instanceof Error ? error.message : "That didn't upload.", "error");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png"
        multiple={multiple}
        className="hidden"
        onChange={(e) => void pick(e.target.files)}
      />
      <Button disabled={disabled || busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="animate-spin" /> : multiple ? <ImagePlus /> : <Camera />}
        {busy ? busyLabel : label}
      </Button>
    </>
  );
}
