"use client";

import { useRef } from "react";

/**
 * Text that looks exactly like the finished page until you click it.
 *
 * contentEditable rather than a textarea on purpose: a textarea is a box with
 * its own font, padding and scrollbar, and the whole point here is that the
 * passage on screen is the passage the candidate reads. Pasting is forced to
 * plain text, because what arrives from Word is a pile of markup.
 */
export function Editable({
  value,
  onSave,
  placeholder,
  className = "",
  as: Tag = "span",
  multiline = true,
}: {
  value: string;
  onSave: (next: string) => void;
  placeholder: string;
  className?: string;
  as?: "span" | "p" | "div" | "h1";
  multiline?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);

  return (
    <Tag
      ref={ref as never}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={placeholder}
      data-placeholder={placeholder}
      tabIndex={0}
      onPaste={(event) => {
        // Plain text only — styled paste would smuggle fonts into the paper.
        event.preventDefault();
        const text = event.clipboardData.getData("text/plain");
        document.execCommand("insertText", false, text);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !multiline) {
          event.preventDefault();
          (event.target as HTMLElement).blur();
        }
        if (event.key === "Escape") {
          if (ref.current) ref.current.textContent = value;
          (event.target as HTMLElement).blur();
        }
      }}
      onBlur={(event) => {
        const next = (event.target as HTMLElement).textContent ?? "";
        if (next !== value) onSave(next);
      }}
      // `empty:` keys off the live DOM rather than the value prop, so the
      // placeholder vanishes the moment you type instead of lingering over
      // your text until the save round-trips.
      className={`cursor-text rounded-[5px] outline-none transition-colors empty:text-muted/70 empty:italic focus:bg-[color-mix(in_oklab,var(--accent)_10%,transparent)] empty:before:content-[attr(data-placeholder)] hover:bg-[color-mix(in_oklab,var(--accent)_6%,transparent)] ${className}`}
    >
      {value}
    </Tag>
  );
}
