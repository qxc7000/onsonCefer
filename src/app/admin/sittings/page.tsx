import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sittings — onsonCefer" };

/**
 * Not built. Step 5 of docs/centre-build.md builds the sittings list, the
 * details panel and the Writing photo upload.
 *
 * A stub rather than nothing, because a sidebar item that 404s is worse
 * than one that says plainly what is coming.
 */
export default function SittingsPage() {
  return (
    <div className="lib">
      <div className="ph">
        <h1>Sittings</h1>
      </div>
      <p className="muted">
        Not built yet. Students take their mocks here once the Telegram login
        and the sitting record exist — steps 4 and 5 of the build.
      </p>
    </div>
  );
}
