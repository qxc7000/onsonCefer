import { Field, input } from "@/components/admin/ui";
import type { MediaFile } from "@/lib/media";

/**
 * The fields that belong to one section only: Listening's recording, Writing's
 * word target and chart, Speaking's timings.
 *
 * Files are chosen from a list rather than typed, because an id is a string of
 * hex nobody should have to copy by hand — and a typo would only show up when
 * a candidate pressed play.
 */
export function PartSkillFields({
  skill,
  part,
  media,
}: {
  /** The paper's section, as the database spells it. */
  skill: string;
  part: {
    audioId: string | null;
    audioSeconds: number | null;
    wordTarget: number | null;
    imageId: string | null;
    prepSeconds: number | null;
    speakSeconds: number | null;
  };
  media: MediaFile[];
}) {
  if (skill === "LISTENING") {
    const audio = media.filter((file) => file.type.startsWith("audio/"));
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Recording"
          hint={
            audio.length === 0
              ? "Nothing uploaded yet — add one under Audio and images."
              : "The recording this part's questions are about."
          }
        >
          <select
            name="audioId"
            defaultValue={part.audioId ?? ""}
            className={input}
          >
            <option value="">No recording</option>
            {audio.map((file) => (
              <option key={file.id} value={file.id}>
                {file.id} · {megabytes(file.bytes)}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Length in seconds"
          hint="Shown to the candidate before they press play."
        >
          <input
            name="audioSeconds"
            type="number"
            min={1}
            defaultValue={part.audioSeconds ?? ""}
            className={input}
          />
        </Field>

        {part.audioId && (
          <div className="sm:col-span-2">
            <audio
              controls
              preload="none"
              src={`/api/media/${part.audioId}`}
              className="h-9 w-full"
            />
          </div>
        )}
      </div>
    );
  }

  if (skill === "WRITING") {
    const images = media.filter((file) => file.type.startsWith("image/"));
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Words asked for" hint="150 for Task 1, 250 for Task 2.">
          <input
            name="wordTarget"
            type="number"
            min={1}
            defaultValue={part.wordTarget ?? ""}
            className={input}
          />
        </Field>

        <Field
          label="Chart or diagram"
          hint="Optional — IELTS Academic Task 1 describes one."
        >
          <select
            name="imageId"
            defaultValue={part.imageId ?? ""}
            className={input}
          >
            <option value="">No image</option>
            {images.map((file) => (
              <option key={file.id} value={file.id}>
                {file.id} · {megabytes(file.bytes)}
              </option>
            ))}
          </select>
        </Field>

        {part.imageId && (
          <div className="sm:col-span-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- a served file id, not a build-time asset */}
            <img
              src={`/api/media/${part.imageId}`}
              alt=""
              className="max-h-48 rounded-md border border-line"
            />
          </div>
        )}
      </div>
    );
  }

  if (skill === "SPEAKING") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Thinking time in seconds"
          hint="0 where the part starts straight away."
        >
          <input
            name="prepSeconds"
            type="number"
            min={0}
            defaultValue={part.prepSeconds ?? ""}
            className={input}
          />
        </Field>
        <Field
          label="Speaking time in seconds"
          hint="How long the recording runs for."
        >
          <input
            name="speakSeconds"
            type="number"
            min={1}
            defaultValue={part.speakSeconds ?? ""}
            className={input}
          />
        </Field>
      </div>
    );
  }

  // Reading has no per-section fields.
  return null;
}

function megabytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
