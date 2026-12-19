// pattern: functional core
// The source card's logic with no DOM (#487): card.js reads the page, calls these and writes the card and the print
// notes. Tested in test/card-core.test.js.

const GAP = 8; // px between the card and its chip or the window's edge
const SHEET_BELOW = 600; // px of window width under which the card is a bottom sheet

// Where the card goes, in page coordinates, next to its chip; null for a bottom sheet (touch, or a narrow window).
// chip: its getBoundingClientRect(); card: its size; view: the window's size and scroll.
export function computeCardPosition(chip, card, view, touch) {
  if (touch || view.width < SHEET_BELOW) return null;
  const left = Math.max(GAP, Math.min(chip.left, view.width - card.width - GAP));
  const below = chip.bottom + GAP + card.height < view.height;
  return {
    left: left + view.scrollX,
    top: (below ? chip.bottom + GAP : chip.top - card.height - GAP) + view.scrollY,
  };
}

// The card's Open button; null with nothing to open. chip: { tagName, href } of the element the card is for.
export function getOpenLink(c, chip) {
  if (!c.url) return null;
  return {
    href: !c.external && chip.tagName === "A" ? chip.href : c.url, // the link's own href, already right for this page
    label: c.external ? "Open document" : "Open page",
    external: !!c.external,
  };
}

// Several pages of one document: "Open page 3, page 7", each page its own link
function buildPageParts(pages) {
  return pages.flatMap((p, i) => [{ text: i ? ", " : "Open " }, { url: p.url, text: `page ${p.page}` }]);
}

// What the card shows. blocks, in order: { text } lines, { pages } links, and { item } for each source of a chip for
// several sources.
export function buildCardView(c, chip) {
  return {
    kind: c.kind,
    icon: c.icon || "doc",
    title: c.title || "",
    blocks: [
      ...c.lines.map((text) => ({ text })),
      ...(c.pages ? [{ pages: buildPageParts(c.pages) }] : []),
      ...(c.items || []).map((it) => ({
        item: {
          title: it.title,
          url: it.url,
          lines: it.lines.filter(Boolean),
          pages: it.pages ? buildPageParts(it.pages) : null,
        },
      })),
    ],
    open: getOpenLink(c, chip),
    also: c.also || null,
  };
}

// Print: each chip's note number (null when its card is unknown) and the cards in the order first cited
export function buildNumberedCards(ids, data) {
  const seen = new Map();
  const list = [];
  const nums = ids.map((id) => {
    const c = data[id];
    if (!c) return null;
    if (!seen.has(c)) seen.set(c, list.push(c));
    return seen.get(c);
  });
  return { nums, list };
}

// One printed source: its title, first line and full address (base: the page's own address)
export function buildPrintEntry(c, base) {
  const url = c.url || c.pages?.[0]?.url;
  return {
    title: c.title || c.kind,
    line: c.lines?.find(Boolean) || "",
    url: url ? new URL(url, base).href : "",
  };
}
