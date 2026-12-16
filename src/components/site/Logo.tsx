// The wordmark, on its own so that client components can use it.
//
// It lives apart from chrome.tsx because that file reads the session, which
// makes it a server module: an error page or any other client component
// importing the logo from there would drag the database into the browser.

export function Logo({ sub }: { sub?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-lg bg-zinc-950 text-[11px] font-bold tracking-tight text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15)]">
        CM
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-[-0.01em] text-zinc-950">CeferMock</span>
        {sub ? <span className="block text-xs text-zinc-500">{sub}</span> : null}
      </span>
    </span>
  );
}
