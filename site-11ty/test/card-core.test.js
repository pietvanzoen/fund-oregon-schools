// The source card's functional core (#487): where the card goes, what it shows, and the print notes
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCardView,
  buildNumberedCards,
  buildPrintEntry,
  computeCardPosition,
  getOpenLink,
} from "../src/assets/card-core.js";

describe("computeCardPosition", () => {
  const view = { width: 1280, height: 800, scrollX: 0, scrollY: 1000 };
  const card = { width: 300, height: 200 };
  it("is a bottom sheet on touch", () =>
    assert.equal(computeCardPosition({ left: 10, top: 10, bottom: 30 }, card, view, true), null));
  it("is a bottom sheet under 600 px wide", () =>
    assert.equal(computeCardPosition({ left: 10, top: 10, bottom: 30 }, card, { ...view, width: 599 }, false), null));
  it("goes 8 px below the chip, on the page", () =>
    // top: bottom 100 + 8 + scroll 1000; 100 + 8 + 200 < 800 fits below
    assert.deepEqual(computeCardPosition({ left: 50, top: 80, bottom: 100 }, card, view, false), {
      left: 50,
      top: 1108,
    }));
  it("goes above the chip when it won't fit below", () =>
    // 700 + 8 + 200 > 800, so top = 680 - 200 - 8 + 1000
    assert.deepEqual(computeCardPosition({ left: 50, top: 680, bottom: 700 }, card, view, false), {
      left: 50,
      top: 1472,
    }));
  it("stays 8 px inside the right edge", () =>
    // 1280 - 300 - 8 = 972
    assert.equal(computeCardPosition({ left: 1200, top: 80, bottom: 100 }, card, view, false).left, 972));
  it("stays 8 px inside the left edge", () =>
    assert.equal(computeCardPosition({ left: 2, top: 80, bottom: 100 }, card, view, false).left, 8));
  it("adds the horizontal scroll", () =>
    assert.equal(
      computeCardPosition({ left: 50, top: 80, bottom: 100 }, card, { ...view, scrollX: 20 }, false).left,
      70,
    ));
});

describe("getOpenLink", () => {
  it("is null with no url", () => assert.equal(getOpenLink({ title: "x" }, { tagName: "BUTTON", href: "" }), null));
  it("opens a document in a new tab", () =>
    assert.deepEqual(
      getOpenLink({ url: "https://a.gov/x.pdf", external: true }, { tagName: "A", href: "https://e/" }),
      {
        href: "https://a.gov/x.pdf",
        label: "Open document",
        external: true,
      },
    ));
  it("uses the chip's own href for a page of this site", () =>
    assert.deepEqual(
      getOpenLink({ url: "/qem/" }, { tagName: "A", href: "https://oregonedtrail.org/qem/index.html" }),
      {
        href: "https://oregonedtrail.org/qem/index.html",
        label: "Open page",
        external: false,
      },
    ));
  it("uses the card's url when the chip isn't a link", () =>
    assert.equal(getOpenLink({ url: "/qem/" }, { tagName: "SPAN" }).href, "/qem/"));
});

describe("buildCardView", () => {
  const chip = { tagName: "BUTTON" };
  it("defaults the icon to a document and hides an empty title", () => {
    const v = buildCardView({ kind: "2 sources", lines: [] }, chip);
    assert.equal(v.icon, "doc");
    assert.equal(v.title, "");
    assert.equal(v.open, null);
    assert.equal(v.also, null);
  });
  it("lists its lines, then its pages", () => {
    const v = buildCardView(
      {
        kind: "Document",
        icon: "news",
        title: "T",
        lines: ["a", "b"],
        pages: [
          { url: "u1", page: 3 },
          { url: "u2", page: 7 },
        ],
      },
      chip,
    );
    assert.equal(v.icon, "news");
    assert.deepEqual(v.blocks, [
      { text: "a" },
      { text: "b" },
      { pages: [{ text: "Open " }, { url: "u1", text: "page 3" }, { text: ", " }, { url: "u2", text: "page 7" }] },
    ]);
  });
  it("lists each source of a multi-source chip, skipping empty lines", () => {
    const v = buildCardView(
      {
        kind: "2 sources",
        lines: [],
        items: [
          { title: "One", url: "u1", lines: ["l1", ""] },
          { title: "Two", lines: [], pages: [{ url: "p", page: 1 }] },
        ],
      },
      chip,
    );
    assert.deepEqual(v.blocks, [
      { item: { title: "One", url: "u1", lines: ["l1"], pages: null } },
      { item: { title: "Two", url: undefined, lines: [], pages: [{ text: "Open " }, { url: "p", text: "page 1" }] } },
    ]);
  });
  it("carries the archived-copy link", () =>
    assert.deepEqual(
      buildCardView({ kind: "Document", lines: [], also: { label: "Archived copy", url: "c" } }, chip).also,
      {
        label: "Archived copy",
        url: "c",
      },
    ));
});

describe("buildNumberedCards", () => {
  it("numbers each card once, in page order, and skips unknown ids", () => {
    const data = { a: { title: "A" }, b: { title: "B" } };
    const { nums, list } = buildNumberedCards(["b", "x", "a", "b"], data);
    assert.deepEqual(nums, [1, null, 2, 1]);
    assert.deepEqual(list, [data.b, data.a]);
  });
});

describe("buildPrintEntry", () => {
  const base = "https://oregonedtrail.org/qem/";
  it("takes the title, the first non-empty line and the full url", () =>
    assert.deepEqual(buildPrintEntry({ title: "T", kind: "Document", lines: ["", "p. 4"], url: "/sources/" }, base), {
      title: "T",
      line: "p. 4",
      url: "https://oregonedtrail.org/sources/",
    }));
  it("falls back to the kind, and to the first page's url", () =>
    assert.deepEqual(buildPrintEntry({ kind: "Sum", pages: [{ url: "x.pdf#page=2", page: 2 }] }, base), {
      title: "Sum",
      line: "",
      url: "https://oregonedtrail.org/qem/x.pdf#page=2",
    }));
  it("has no url when the card has none", () => assert.equal(buildPrintEntry({ title: "T" }, base).url, ""));
});
