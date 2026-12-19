// Page rendering (src/_includes/archive/page.js): citation chips, first-mention links, [[links]], analysis boxes.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Page, renderAnalysisBoxes, renderNumberTiles, renderPageMeta } from "../src/_includes/archive/page.js";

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
    renderAnalysisBoxes("Analysis: it rose."),
    '<aside class="analysis">\n\n**Our analysis:** it rose.\n\n</aside>',
  ));

describe("renderPageMeta", () => {
  it("gives the last-updated date and each source file", () => {
    const html = renderPageMeta(ctx, ["a.md"]);
    assert.ok(html.startsWith("<p>Last updated Feb. 4, 2026 · Source on GitHub: "));
    assert.ok(html.includes("<code>a.md</code>"));
  });
  it("leaves the date out when git has none", () =>
    assert.ok(renderPageMeta(ctx, ["z.md"]).startsWith("<p>Source on GitHub")));
});

describe("linkMentions", () => {
  const entities = {
    "term:QEM gap": { kind: "Term", url: "/glossary/qem-gap/", term: "QEM gap", ci: true, lines: [] },
    "term:QEM": {
      kind: "Abbreviation",
      url: "/glossary/qem/",
      term: "QEM",
      full: "Quality Education Model",
      lines: [],
    },
    "person:ann": { kind: "Person", url: "/people/ann/", name: "Ann Lee", lines: [] },
  };
  const gl = (w, url, id) => `<a class="gl" href="${url}" data-card="${id}">${w}</a>`;
  const qemGap = (w = "QEM gap") => gl(w, "/glossary/qem-gap/", "term:QEM gap");
  const qem = (w = "QEM") => gl(w, "/glossary/qem/", "term:QEM");
  const ann = (w = "Ann Lee") => `<a href="/people/ann/" data-card="person:ann">${w}</a>`;
  const fresh = (termRes = []) => new Page({ entities, termRes }, "topic:x", "/topics/x/", "X");

  it("links the longest name first when names overlap, and each only once per page", () =>
    assert.equal(
      fresh().linkMentions("<p>The QEM gap is big, and the QEM is a model. QEM gap again.</p>"),
      `<p>The ${qemGap()} is big, and the ${qem()} is a model. QEM gap again.</p>`,
    ));
  it("links a term of art in any case, with the text as written", () =>
    assert.equal(fresh().linkMentions("<p>The qem GAP.</p>"), `<p>The ${qemGap("qem GAP")}.</p>`));
  it("links an abbreviation's full name to the abbreviation, in any case", () =>
    assert.equal(
      fresh().linkMentions("<p>the quality education model</p>"),
      `<p>the ${qem("quality education model")}</p>`,
    ));
  it("matches a name or an abbreviation only in its own case", () =>
    assert.equal(fresh().linkMentions("<p>ann lee and qem</p>"), "<p>ann lee and qem</p>"));
  it("doesn't match inside a longer word or a hyphenated one", () =>
    assert.equal(
      fresh().linkMentions("<p>QEMs and pre-QEM and QEM-based</p>"),
      "<p>QEMs and pre-QEM and QEM-based</p>",
    ));
  it("keeps the first mention across calls on one page", () => {
    const p = fresh();
    assert.equal(p.linkMentions("<p>Ann Lee</p>"), `<p>${ann()}</p>`);
    assert.equal(p.linkMentions("<p>Ann Lee</p>"), "<p>Ann Lee</p>");
  });
  it("skips text inside <abbr>, links, code and headings", () => {
    const html = '<abbr>QEM</abbr> <a href="/elsewhere/">QEM</a> <code>QEM</code> <h2>QEM</h2>';
    assert.equal(fresh().linkMentions(html), html);
  });
  it("skips text inside an aria-hidden element, nested tags of the same name included, then links after it", () => {
    const html = '<div aria-hidden="true"><div>QEM</div> QEM</div> QEM';
    assert.equal(fresh().linkMentions(html), `<div aria-hidden="true"><div>QEM</div> QEM</div> ${qem()}`);
  });
  it("resumes linking after an aria-hidden span with a child tag closes", () => {
    const html = '<p><span aria-hidden="true">QEM <b>x</b> QEM</span> and QEM</p>';
    assert.equal(fresh().linkMentions(html), `<p><span aria-hidden="true">QEM <b>x</b> QEM</span> and ${qem()}</p>`);
  });
  it("adds a card to a link already on the page, keeping its anchor, and counts it as the first mention", () => {
    const p = fresh();
    const out = p.linkMentions('<p><a href="/people/ann/#roles">her</a> and Ann Lee</p>');
    assert.equal(out, '<p><a href="/people/ann/#roles" data-card="person:ann">her</a> and Ann Lee</p>');
    assert.ok(p.refs.has("person:ann"));
    assert.equal(p.cards["person:ann"], entities["person:ann"]);
  });
  it("leaves a link to a page that isn't an entity alone", () =>
    assert.equal(fresh().linkMentions('<a href="/nowhere/">x</a>'), '<a href="/nowhere/">x</a>'));
  it("notes a glossary term on the page only where it appears in linkable text", () => {
    const g = { term: "QEM" };
    const hidden = fresh([[g, [/QEM/]]]);
    hidden.linkMentions("<abbr>QEM</abbr>");
    assert.equal(hidden.terms.size, 0);
    const shown = fresh([[g, [/QEM/]]]);
    shown.linkMentions("<p>QEM</p>");
    assert.ok(shown.terms.has(g));
    assert.ok(shown.refs.has("glossary:qem"));
  });
  it("doesn't list a term on its own page", () => {
    const g = { term: "QEM" };
    const p = new Page({ entities, termRes: [[g, [/QEM/]]] }, "glossary:qem", "/glossary/qem/", "QEM");
    p.linkMentions("<p>QEM</p>");
    assert.equal(p.terms.size, 0);
  });
});

describe("renderNumberTiles", () => {
  const section = (...rows) =>
    `## Derived figures\n\n| Figure | Value | Source |\n|---|---|---|\n${rows.join("\n")}\n\n## Next\n\nText.\n`;
  const row = (label, value, tag = "[DER:gap/a]") => `| ${label} | ${value} | ${tag} |`;

  it("turns up to four short rows with a derived tag into tiles, keeping the text around them", () => {
    const text = section(row("**Gap**", "$5 million"), row("Total", "12%", "[DER:gap/b]"));
    assert.equal(
      renderNumberTiles(text),
      '## Derived figures\n\n<ul class="tiles">' +
        '<li class="tile"><span class="tile-value">$5 million</span><span class="vh">: </span><span class="tile-label"><strong>Gap</strong></span> [DER:gap/a]</li>' +
        '<li class="tile"><span class="tile-value">12%</span><span class="vh">: </span><span class="tile-label">Total</span> [DER:gap/b]</li>' +
        "</ul>\n\n## Next\n\nText.\n",
    );
  });
  it("still makes tiles at four rows and a value of sixteen characters", () => {
    // "$1,234,567,890.1" is 16 characters
    const text = section(row("A", "$1,234,567,890.1"), row("B", "1"), row("C", "2"), row("D", "3"));
    assert.equal(renderNumberTiles(text).match(/class="tile"/g).length, 4);
  });
  it("leaves the table at five rows", () => {
    const text = section(row("A", "1"), row("B", "2"), row("C", "3"), row("D", "4"), row("E", "5"));
    assert.equal(renderNumberTiles(text), text);
  });
  it("leaves the table when a value is seventeen characters long", () => {
    const text = section(row("A", "$1,234,567,890.12"));
    assert.equal(renderNumberTiles(text), text);
  });
  it("leaves the table when a row has no derived tag or no value", () => {
    const untagged = section(row("A", "1", "[SRC:a.pdf p.1]"));
    assert.equal(renderNumberTiles(untagged), untagged);
    const empty = section(row("A", ""));
    assert.equal(renderNumberTiles(empty), empty);
  });
  it("leaves the table when there is no Value column after the first", () => {
    const noValue = "## Derived figures\n\n| Figure | Amount | Source |\n|---|---|---|\n| A | 1 | [DER:a/b] |\n";
    assert.equal(renderNumberTiles(noValue), noValue);
    const first = "## Derived figures\n\n| Value | Figure | Source |\n|---|---|---|\n| 1 | A | [DER:a/b] |\n";
    assert.equal(renderNumberTiles(first), first);
  });
  it("leaves a section with a header and no rows, and a text with no such section", () => {
    const empty = "## Derived figures\n\n| Figure | Value | Source |\n|---|---|---|\n";
    assert.equal(renderNumberTiles(empty), empty);
    assert.equal(
      renderNumberTiles("## Other\n\n| A | Value |\n|---|---|\n| x | 1 |\n"),
      "## Other\n\n| A | Value |\n|---|---|\n| x | 1 |\n",
    );
  });
});
