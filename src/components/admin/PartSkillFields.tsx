import { AttachFile } from "@/components/admin/AttachFile";
import { Field, input } from "@/components/admin/ui";
import { attachFile } from "@/lib/admin/actions";

/**
 * The fields that belong to one section only: Listening's recording, Writing's
 * word target and chart, Speaking's timings.
 *
 * A file is uploaded here, in the part that needs it, rather than on a media
 * page of its own. A separate library meant picking between rows of hex with
 * no way to tell which recording was which; here you choose the file once and
 * what you see afterwards is what you called it.
 */
export function PartSkillFields({
  skill,
  part,
  partId,
  paperId,
  audioName,
  imageName,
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
  partId: string;
  paperId: string;
  /** What the attached files were called when they were uploaded. */
  audioName: string | null;
  imageName: string | null;
}) {
  if (skill === "LISTENING") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <p className="text-[12px] font-semibold tracking-[0.04em] text-muted uppercase">
            Recording
          </p>
          <div className="mt-1.5">
            <AttachFile
              kind="audio"
              partId={partId}
              paperId={paperId}
              current={part.audioId}
              currentName={audioName}
              onAttached={attachFile}
            />
          </div>
        </div>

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
      </div>
    );
  }

  if (skill === "WRITING") {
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

        <div className="sm:col-span-2">
          <p className="text-[12px] font-semibold tracking-[0.04em] text-muted uppercase">
            Chart or diagram
          </p>
          <p className="mt-0.5 text-[12.5px] text-muted">
            Optional — IELTS Task 1 describes one.
          </p>
          <div className="mt-1.5">
            <AttachFile
              kind="image"
              partId={partId}
              paperId={paperId}
              current={part.imageId}
              currentName={imageName}
              onAttached={attachFile}
            />
          </div>
        </div>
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

