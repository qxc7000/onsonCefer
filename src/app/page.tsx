import OnwardSummitTemplate from "@/components/ui/onward-summit-template";

/**
 * Landing page — one screen, no scrolling.
 *
 * Built on the Onward Summit template (MIT — see
 * src/components/ui/LICENSE-onward-summit-template.md), with every section
 * below the hero switched off. There is no real content to put there yet, and
 * filling it with decoration would only be bloat. Everything that would have
 * been a section is a page in the nav instead.
 */

/**
 * The template's own cobalt palette: navy hero, yellow-green buttons. The
 * accent has to be bright because a blue or dark button would disappear into
 * the navy gradient — and the rest of the site now uses the same green, so
 * there is one accent across the whole product.
 *
 * Alternatives if you want a different hero: "emerald", "dusk", "ember".
 */
const PALETTE = "cobalt" as const;

export default function Home() {
  return (
    <OnwardSummitTemplate
      brand="onsonCefer"
      title="Multilevel"
      tagline={"Mock tests for the national English exam.\nSit it at our centre. Your result comes to Telegram."}
      palette={PALETTE}
      glyph="arrow"
      // Pages, not sections — the centre of the nav.
      navLinks={[{ label: "FAQ", href: "/faq" }]}
      // No sign-in and no hero button. Candidates sit the exam at the centre,
      // on /centre, and there is nothing here for them to start or log in to.
      // These are left off rather than pointed somewhere else, because any
      // other destination would be a promise the site cannot keep.
      // null, not undefined: undefined falls through to the template's own
      // default and puts the button back.
      register={null}
      heroCta={undefined}
      // The event date slot: empty, so it is hidden.
      date=""
      city=""
      // Nothing below the hero. The page does not scroll.
      expect={null}
      guests={null}
      agenda={null}
      speakers={null}
      venue={null}
      faq={null}
      cta={null}
      footer={null}
    />
  );
}
