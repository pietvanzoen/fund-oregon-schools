// The page frame (layout.js) and its link-preview card (og-layout.js), on small fixtures with hand-worked values.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderLayout } from "../src/_includes/layout.js";
import { computeTitleSize, formatAddress, toCardPath } from "../src/_includes/og-layout.js";

describe("link-preview card", () => {
  it("names one PNG per page under /og/", () => {
    assert.equal(toCardPath("/"), "/og/index.png");
    assert.equal(toCardPath("/topics/formula/"), "/og/topics/formula.png");
  });
  it("shows the page's address without the scheme or trailing slash", () => {
    assert.equal(formatAddress("/"), "oregonedtrail.org");
    assert.equal(formatAddress("/topics/formula/"), "oregonedtrail.org/topics/formula");
  });
  it("shrinks a title past 50 characters, and again past 90", () => {
    assert.equal(computeTitleSize("x".repeat(50)), 64);
    assert.equal(computeTitleSize("x".repeat(51)), 54);
    assert.equal(computeTitleSize("x".repeat(90)), 54);
    assert.equal(computeTitleSize("x".repeat(91)), 46);
  });
});

const page = (o) => renderLayout({ url: "/topics/a/", title: "A", body: "", cards: {}, ...o });

describe("renderLayout", () => {
  it("only the home title carries the domain", () => {
    assert.match(page({ url: "/" }), /<title>OregonEdTrail\.org: following/);
    assert.match(page({ seo: "A long" }), /<title>A long · Oregon Ed Trail<\/title>/);
  });
  it("an indexable page names its card; a noindex page has no og:image and a small card", () => {
    const html = page({});
    assert.ok(html.includes('<meta property="og:image" content="https://oregonedtrail.org/og/topics/a.png">'));
    assert.ok(html.includes('<meta property="og:image:alt" content="Oregon Ed Trail: A">'));
    const hidden = page({ noindex: true });
    assert.ok(hidden.includes('<meta name="robots" content="noindex">'));
    assert.ok(!hidden.includes("og:image"));
    assert.ok(hidden.includes('<meta name="twitter:card" content="summary">'));
  });
  it("escapes < in the cards JSON so a </script> in a card can't end the script", () => {
    const html = page({ cards: { x: "</script><b>" } });
    assert.ok(html.includes('{"x":"\\u003c/script>\\u003cb>"}'));
    assert.ok(!html.includes("</script><b>"));
  });
  it("a page in the search index carries its kind and line; a module script loads as a module", () => {
    assert.ok(page({ search: { kind: "topic", line: "L" } }).includes('data-pagefind-filter="kind:topic"'));
    assert.ok(!page({}).includes("data-pagefind-body"));
    assert.ok(page({ module: "search" }).includes('<script type="module" src="/assets/search.js"></script>'));
  });
});
