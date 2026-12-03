import Link from "next/link";

const pages = [
  { label: "Tests", href: "/test" },
  { label: "FAQ", href: "/faq" },
];

/**
 * Header for every page that is not the landing page. Same three-part layout
 * as the landing nav — brand left, pages centre, account right — and the same
 * rounded pills, in their light form. On white there is nothing to frost, so
 * the pills are a faint wash and a hairline instead of glass.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-panel/85 backdrop-blur-xl">
      <div className="mx-auto grid h-14 max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-6">
        <Link
          href="/"
          className="text-[18px] font-semibold tracking-[-0.04em] whitespace-nowrap"
        >
          onsonCefer
        </Link>

        <nav
          aria-label="Pages"
          className="flex items-center gap-2 justify-self-center"
        >
          {pages.map((page) => (
            <Link
              key={page.href}
              href={page.href}
              className="rounded-full border border-line bg-tint px-[15px] py-[7px] text-[13.5px] font-medium transition-colors hover:border-foreground/20 hover:bg-foreground/[0.055]"
            >
              {page.label}
            </Link>
          ))}
        </nav>

        <Link
          href="/account"
          className="justify-self-end rounded-full bg-accent px-[15px] py-[7px] text-[13px] font-medium whitespace-nowrap text-accent-ink transition-colors hover:bg-accent-hover"
        >
          Sign in
        </Link>
      </div>
    </header>
  );
}
