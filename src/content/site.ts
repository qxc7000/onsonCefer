// Everything on the public site that only the centre can tell us.
// Fill these in before going live. Anything still in [BRACKETS] shows on the
// page as it is, so search the site for "[" before launch.

export const site = {
  /** e.g. "Tashkent". Empty = the page just says "at our centre". */
  city: "",
  centreName: "[CENTRE NAME]",
  address: "[ADDRESS]",
  /** e.g. "Mon–Sat, 9:00–18:00" */
  hours: "[OPENING HOURS]",
  phone: "[PHONE]",
  /** Telegram username for bookings, without the @. Empty = booking buttons scroll to "How to book". */
  telegram: "cefermock_bot",
  prices: [
    { label: "One section", price: "[PRICE]" },
    { label: "Full mock, all four sections", price: "[PRICE]" },
  ],
};

export const bookHref = site.telegram ? `https://t.me/${site.telegram}` : "/#book";
export const telegramLabel = site.telegram ? `@${site.telegram}` : "[@USERNAME]";
