// pattern: mixed (needs refactoring): pagination.before
// One link-preview card (og:image) per page; layout.js points each page's og:image at it
import { cardPath, renderCard } from "./_includes/og-card.js";

export const data = {
  pagination: {
    data: "archive.pages",
    size: 1,
    alias: "card",
    // The home page isn't in archive.pages; the card title matches the page's og:title
    before: (pages, { archive }) => [
      { url: "/", description: archive.home.description },
      ...pages.filter((p) => !p.noindex).map((p) => ({ url: p.url, title: p.seo || p.title, kind: p.cardKind })),
    ],
  },
  // Drawn only in CI (GitHub Actions sets CI), which builds what deploys; about 10 s a build. Preview locally with CI=1
  permalink: (d) => !!process.env.CI && cardPath(d.card.url),
  eleventyExcludeFromCollections: true,
};

export function render({ card }) {
  return process.env.CI ? renderCard(card) : ""; // Eleventy renders a page even with permalink false
}
