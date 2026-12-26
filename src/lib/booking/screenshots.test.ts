import { describe, expect, it } from "vitest";
import { contentTypeOf, isAllowedType, sniffImageType } from "./screenshots";

/**
 * What a payment screenshot is allowed to be, and how we know.
 *
 * Telegram's file server answers `application/octet-stream` for photos.
 * The bot believed that header, so `saveScreenshot` refused every
 * screenshot ever sent through the bot — and because it threw rather
 * than answering, the owner got "failed to handle a message" and the
 * student got nothing at all.
 */

const bytes = (...head: number[]) => new Uint8Array([...head, ...Array(32).fill(0)]);

const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0);
const WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, // RIFF
  0x24, 0x00, 0x00, 0x00, // size
  0x57, 0x45, 0x42, 0x50, // WEBP
  ...Array(20).fill(0),
]);

describe("reading the type off the file", () => {
  it("knows the three kinds we store", () => {
    expect(sniffImageType(PNG)).toBe("image/png");
    expect(sniffImageType(JPEG)).toBe("image/jpeg");
    expect(sniffImageType(WEBP)).toBe("image/webp");
  });

  it("refuses anything else, rather than guessing", () => {
    expect(sniffImageType(bytes(0x25, 0x50, 0x44, 0x46))).toBeNull(); // %PDF
    expect(sniffImageType(bytes(0x47, 0x49, 0x46, 0x38))).toBeNull(); // GIF8
    expect(sniffImageType(new Uint8Array())).toBeNull();
    expect(sniffImageType(bytes(0x00))).toBeNull();
  });

  it("is not fooled by RIFF that is not a WebP", () => {
    // A .wav is RIFF too, and its twelfth byte says WAVE.
    const wav = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
      ...Array(20).fill(0),
    ]);
    expect(sniffImageType(wav)).toBeNull();
  });

  it("agrees with what the rest of the module will accept", () => {
    for (const type of [PNG, JPEG, WEBP].map((b) => sniffImageType(b)!)) {
      expect(isAllowedType(type)).toBe(true);
    }
    expect(isAllowedType("application/octet-stream")).toBe(false);
    expect(isAllowedType("image/heic")).toBe(false);
    // Charsets and case are not the student's problem.
    expect(isAllowedType("IMAGE/PNG; charset=binary")).toBe(true);
  });

  it("names a stored file the same way round", () => {
    expect(contentTypeOf("abc.png")).toBe("image/png");
    expect(contentTypeOf("abc.jpg")).toBe("image/jpeg");
    expect(contentTypeOf("abc.webp")).toBe("image/webp");
    expect(contentTypeOf("abc.pdf")).toBe("application/octet-stream");
  });
});
