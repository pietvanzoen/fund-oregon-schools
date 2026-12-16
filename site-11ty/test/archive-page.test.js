// Page rendering (src/_includes/archive/page.js): citation chips, first-mention links, [[links]], analysis boxes.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { markAnalysis, Page, pageMeta } from "../src/_includes/archive/page.js";

const ctx = {
  srcInfo: {
    "a.pdf": { title: "Alpha", url: "https://x/a.pdf" },
    "b.pdf": { title: "Beta", url: "https://x/b.pdf" },
  },
  news: {},
  derived: {
    "d/a": { id: "a", kind: "sum", label: "Total" },
    "d/b": { id: "b", kind: "est", label: "Guess" },
  },
  dataRows: {},
  visuals: {},
  FILE_ENTITY: {},
  termRes: [],
  entities: {
    "person:jane": {
      kind: "Person",
      icon: "person",
      title: "Rep. Jane Roe",
      url: "/people/jane/",
      lines: [],
      name: "Jane Roe",
    },
  },
  gitDate: (files) => (files[0] === "a.md" ? "2026-02-04" : ""),
};
const render = (text) => {
  const p = new Page(ctx, "t", "/t/", "T");
  return [p, p.render(text, "t.md")];
};

describe("citation chips", () => {
  it("makes one tag one icon-only chip named by aria-label", () => {
    const [, html] = render("Spent. [SRC:a.pdf p.2]");
    assert.match(
      html,
      /<a class="cite cite-src" data-card="cite:SRC:a\.pdf p\.2" aria-label="Alpha, p\.2" href="https:\/\/x\/a\.pdf#page=2"/,
    );
    assert.ok(!html.includes("cite-n"));
    assert.ok(!html.includes(">Alpha"));
  });
  it("makes back-to-back tags one button chip with a count", () => {
    const [, html] = render("Spent. [SRC:a.pdf p.2] [SRC:b.pdf p.1]");
    assert.equal(html.match(/class="cite /g).length, 1);
    assert.match(html, /<button type="button" class="cite cite-src"[^>]*aria-label="2 sources: Alpha; Beta"/);
    assert.match(html, /<span class="cite-n" aria-hidden="true">2<\/span>/);
  });
  it("shares one entry between two pages of one document", () => {
    const [p, html] = render("Spent. [SRC:a.pdf p.2] [SRC:a.pdf p.5]");
    assert.match(html, /aria-label="Alpha, pages 2 and 5"/);
    assert.ok(!html.includes("cite-n"));
    assert.deepEqual(
      Object.values(p.cards).map((c) => c.chip),
      ["Alpha, pp.2, 5"],
    );
  });
  it("starts our own figures' titles with Sum: or Estimate: in a mixed run", () => {
    const [p] = render("Spent. [DER:d/a] [DER:d/b] [SRC:a.pdf p.2]");
    const items = Object.values(p.cards)[0].items;
    assert.deepEqual(
      items.map((i) => i.title),
      ["Sum: Total", "Estimate: Guess", "Alpha"],
    );
  });
  it("shows the stack icon only when a run's kinds differ", () => {
    const icons = (t) => Object.values(render(t)[0].cards).map((c) => c.icon);
    assert.deepEqual(icons("Spent. [DER:d/a] [SRC:a.pdf p.2]"), ["stack"]);
    assert.deepEqual(icons("Spent. [DER:d/a] [DER:d/b]"), ["calc"]);
  });
  it("wraps punctuation right after a chip with it", () => {
    const [, html] = render("Spent [SRC:a.pdf p.2], then more.");
    assert.match(html, /<span class="cite-w"><a class="cite[^>]*><svg[\s\S]*<\/a>,<\/span> then more/);
  });
});

it("links a person on first mention only", () => {
  const [p, html] = render("Jane Roe spoke. Later Jane Roe voted.");
  assert.equal(html.match(/data-card="person:jane"/g).length, 1);
  assert.ok(
    html.startsWith('<p><a href="/people/jane/" data-card="person:jane">Jane Roe</a> spoke. Later Jane Roe voted.'),
  );
  assert.ok(p.refs.has("person:jane"));
});

it("throws on a [[link]] to nothing", () =>
  assert.throws(() => render("See [[nope]]."), /t\.md: unknown link \[\[nope\]\]/));

it("boxes a paragraph that starts with Analysis:", () =>
  assert.equal(
    markAnalysis("Analysis: it rose."),
    '<aside class="analysis">\n\n**Our analysis:** it rose.\n\n</aside>',
  ));

describe("pageMeta", () => {
  it("gives the last-updated date and each source file", () => {
    const html = pageMeta(ctx, ["a.md"]);
    assert.ok(html.startsWith("<p>Last updated Feb. 4, 2026 · Source on GitHub: "));
    assert.ok(html.includes("<code>a.md</code>"));
  });
  it("leaves the date out when git has none", () =>
    assert.ok(pageMeta(ctx, ["z.md"]).startsWith("<p>Source on GitHub")));
});
