/**
 * Checks the media layer: a file saved is a file served, byte ranges come back
 * correctly, and a crafted id cannot reach outside the media directory.
 *
 * Run with: npm run verify:media
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

let failures = 0;
const pass = (message: string) => console.log(`PASS ${message}`);
const fail = (message: string) => {
  failures++;
  console.error(`FAIL ${message}`);
};
const check = (ok: boolean, message: string) =>
  ok ? pass(message) : fail(message);

async function main() {
  // A throwaway directory, so a test run never touches real uploads.
  const dir = await mkdtemp(path.join(tmpdir(), "onsoncefer-media-"));
  process.env.MEDIA_DIR = dir;

  // Imported after MEDIA_DIR is set, since mediaDir() reads it per call.
  const { saveMedia, readMedia, listMedia, deleteMedia, mediaSize, isMediaId } =
    await import("@/lib/media");
  const { GET } = await import("@/app/api/media/[id]/route");

  // 256 bytes of recognisable content, standing in for a recording.
  const body = new Uint8Array(256).map((_, i) => i % 256);

  const saved = await saveMedia(body, "audio/mpeg");
  check(saved.id.endsWith(".mp3"), `saved with an mp3 id (${saved.id})`);
  check(isMediaId(saved.id), "the id it chose passes its own validation");
  check(saved.bytes === 256, "256 bytes in, 256 bytes recorded");

  const read = await readMedia(saved.id);
  check(read !== null && read.length === 256, "read back at full length");
  check(
    read !== null && Buffer.from(body).equals(read),
    "read back byte for byte",
  );
  check((await mediaSize(saved.id)) === 256, "size on disk is 256");

  const listed = await listMedia();
  check(listed.length === 1, "listed exactly one file");
  check(
    listed[0]?.type === "audio/mpeg",
    `media type derived from the extension (${listed[0]?.type})`,
  );

  // --- the route handler ---------------------------------------------------
  const params = (id: string) => ({ params: Promise.resolve({ id }) });

  const whole = await GET(new Request("http://x/"), params(saved.id));
  check(whole.status === 200, "a plain GET is 200");
  check(
    whole.headers.get("content-type") === "audio/mpeg",
    "served as audio/mpeg",
  );
  check(
    whole.headers.get("accept-ranges") === "bytes",
    "advertises byte ranges, which <audio> needs to seek",
  );
  check(
    (await whole.arrayBuffer()).byteLength === 256,
    "the whole file comes back",
  );

  const ranged = await GET(
    new Request("http://x/", { headers: { range: "bytes=10-19" } }),
    params(saved.id),
  );
  check(ranged.status === 206, "a range request is 206");
  check(
    ranged.headers.get("content-range") === "bytes 10-19/256",
    `content-range is right (${ranged.headers.get("content-range")})`,
  );
  const slice = Buffer.from(await ranged.arrayBuffer());
  check(slice.length === 10, "ten bytes asked for, ten returned");
  check(
    slice.equals(Buffer.from(body.subarray(10, 20))),
    "and they are the right ten bytes",
  );

  // An open-ended range, which is what a player sends first.
  const open = await GET(
    new Request("http://x/", { headers: { range: "bytes=200-" } }),
    params(saved.id),
  );
  check(
    open.status === 206 && open.headers.get("content-range") === "bytes 200-255/256",
    "an open-ended range runs to the end",
  );

  const past = await GET(
    new Request("http://x/", { headers: { range: "bytes=999-" } }),
    params(saved.id),
  );
  check(past.status === 416, "a range past the end is 416, not a truncated 206");

  const missing = await GET(new Request("http://x/"), params("deadbeef00.mp3"));
  check(missing.status === 404, "an id with no file is 404");

  // --- ids that must be refused -------------------------------------------
  for (const bad of [
    "../../etc/passwd",
    "..%2f..%2fetc%2fpasswd",
    "/etc/passwd",
    "a/b.mp3",
    "short.mp3",
    "abcdefgh.exe",
    "ABCDEFGH.mp3",
    "",
  ]) {
    const response = await GET(new Request("http://x/"), params(bad));
    check(response.status === 404, `refused "${bad}"`);
    check(!isMediaId(bad), `and it is not a valid id: "${bad}"`);
  }

  check(await deleteMedia(saved.id), "deleted");
  check((await listMedia()).length === 0, "nothing left after deleting");
  check(!(await deleteMedia(saved.id)), "deleting it twice reports false");

  await rm(dir, { recursive: true, force: true });

  console.log(
    failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
