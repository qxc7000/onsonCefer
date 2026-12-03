"use client";

import { useRouter } from "next/navigation";

/**
 * Picks a part at random. Chosen in the browser on click rather than on the
 * server, so a prerendered page cannot hand everyone the same "random" test.
 */
export function RandomTestButton({
  slugs,
  basePath,
}: {
  slugs: string[];
  basePath: string;
}) {
  const router = useRouter();

  function go() {
    if (slugs.length === 0) return;
    const slug = slugs[Math.floor(Math.random() * slugs.length)];
    router.push(`${basePath}/${slug}`);
  }

  return (
    <button
      type="button"
      onClick={go}
      disabled={slugs.length === 0}
      className="rounded-full bg-accent px-6 py-3 text-[14.5px] font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-50"
    >
      Give me a random part
    </button>
  );
}
