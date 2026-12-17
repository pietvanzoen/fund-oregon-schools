// The pure parts of the build's shell and frame: the preview card (og-layout.js), the git log (data.js) and the page
// frame (layout.js), on small fixtures with hand-worked values.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { newestDate, parseGitLog } from "../src/_includes/archive/data.js";
import { layout } from "../src/_includes/layout.js";
import { address, cardPath, titleSize } from "../src/_includes/og-layout.js";

describe("link-preview card", () => {
  it("names one PNG per page under /og/", () => {
    assert.equal(cardPath("/"), "/og/index.png");
    assert.equal(cardPath("/topics/formula/"), "/og/topics/formula.png");
  });
  it("shows the page's address without the scheme or trailing slash", () => {
    assert.equal(address("/"), "oregonedtrail.org");
    assert.equal(address("/topics/formula/"), "oregonedtrail.org/topics/formula");
  });
  it("shrinks a title past 50 characters, and again past 90", () => {
    assert.equal(titleSize("x".repeat(50)), 64);
    assert.equal(titleSize("x".repeat(51)), 54);
    assert.equal(titleSize("x".repeat(90)), 54);
    assert.equal(titleSize("x".repeat(91)), 46);
  });
});

// two commits, newest first, as `git log --name-only --format=%x01%cs` prints them
const LOG = "\x012026-12-17\n\na.md\nb/c.md\n\n\x012026-12-10\n\na.md\nd/e.md\n";

describe("git log", () => {
  it("keeps each file's newest commit", () => {
    assert.deepEqual(
      [...parseGitLog(LOG)],
      [
        ["a.md", [1, "2026-12-17"]],
        ["b/c.md", [1, "2026-12-17"]],
        ["d/e.md", [2, "2026-12-10"]],
      ],
    );
  });
  it("is empty when git printed nothing", () => assert.equal(parseGitLog("").size, 0));
  it("dates a set of files and folders by the newest commit touching any of them", () => {
    const log = parseGitLog(LOG);
    assert.equal(newestDate(log, ["d"]), "2026-12-10");
    assert.equal(newestDate(log, ["d", "b"]), "2026-12-17");
    assert.equal(newestDate(log, ["d/e.md"]), "2026-12-10");
    // a folder matches by its path, not a prefix of a name
    assert.equal(newestDate(log, ["d/e"]), "");
    assert.equal(newestDate(log, []), "");
  });
});

const page = (o) => layout({ url: "/topics/a/", title: "A", body: "", cards: {}, ...o });

describe("layout", () => {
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
