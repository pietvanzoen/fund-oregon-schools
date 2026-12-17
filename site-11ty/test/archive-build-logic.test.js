// The build's page fields (build.js), the terms box (finish.js), mention links and number tiles (page.js), on small fixtures with hand-worked results.
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { build } from "../src/_includes/archive/build.js";
import { finish } from "../src/_includes/archive/finish.js";
import { load } from "../src/_includes/archive/load.js";
import { numberTiles, Page } from "../src/_includes/archive/page.js";

describe("build: fields each page hands to the layout", () => {
  // The real data tables and charts (the calculator and the charts need them), with topics and a person of our own added.
  // Every assertion is about those added pages.
  const topic = (data, title) => ({
    data: { group: "How much", ...data },
    content: `# ${title}\n\nNote.\n\n## Analysis\n\nBody text.\n`,
  });
  let out;
  const page = (url) => out.pages.find((p) => p.url === url);
  before(() => {
    const real = load();
    out = build({
      ...real,
      topics: {
        ...real.topics,
        "zz-full.md": topic({ summary: "Full summary.", description: "Full description." }, "ZZ Full"),
        "zz-sum.md": topic({ summary: "Only a summary." }, "ZZ Sum"),
        "zz-none.md": topic({}, "ZZ None"),
        "zz-part.md": topic({ parent: "zz-full", summary: "Part summary." }, "ZZ Part"),
      },
      people: [
        ...real.people,
        {
          id: "zzp",
          name: "Zed Person",
          office: "Senator",
          district: "9",
          party: "D",
          area: "Salem",
          official_page: "",
          role_2025_26: "Member",
          role_2027: "",
          profile: "",
          source: "plain text",
        },
      ],
    });
  });

  it("gives a top-level topic the Home and Topics crumbs", () =>
    assert.deepEqual(page("/topics/zz-full/").crumbs, [
      ["Home", "/"],
      ["Topics", "/topics/"],
    ]));
  it("adds a part page's parent to its crumbs", () =>
    assert.deepEqual(page("/topics/zz-part/").crumbs, [
      ["Home", "/"],
      ["Topics", "/topics/"],
      ["ZZ Full", "/topics/zz-full/"],
    ]));
  it("gives a page that isn't a topic only the Home crumb", () => {
    assert.deepEqual(page("/who-decides/").crumbs, [["Home", "/"]]);
    assert.deepEqual(page("/people/zzp/").crumbs, [["Home", "/"]]);
  });

  it("describes a page by its own description, else its summary, else nothing", () => {
    assert.equal(page("/topics/zz-full/").description, "Full description.");
    assert.equal(page("/topics/zz-sum/").description, "Only a summary.");
    assert.equal(page("/topics/zz-none/").description, "");
  });

  it("hands the layout the search kind and line of a topic, the line being its summary", () => {
    assert.deepEqual(page("/topics/zz-full/").search, { kind: "Topic", line: "Full summary." });
    assert.deepEqual(page("/topics/zz-none/").search, { kind: "Topic", line: "" });
  });
  it("hands a person's page its kind and a line of office, district, party and area", () =>
    assert.deepEqual(page("/people/zzp/").search, { kind: "Person", line: "Senator, District 9 · Democrat · Salem" }));
  it("hands a list page no search entry", () => {
    assert.equal(page("/topics/").search, null);
    assert.equal(page("/who-decides/").search, null);
  });

  it("marks a person with no profile file a stub, and no other page", () => {
    assert.equal(page("/people/zzp/").stub, true);
    assert.equal(page("/topics/zz-full/").stub, false);
    assert.equal(page("/who-decides/").stub, false);
  });
  it("flags a person with no profile a stub in the nav as well", () =>
    assert.equal(out.nav.people.find((p) => p.name === "Zed Person").stub, true));
  it("leaves the topics' text out of the nav", () => {
    assert.ok(out.nav.topics.length > 4);
    assert.ok(out.nav.topics.every((t) => !("text" in t)));
  });

  it("marks the retired pages noindex and the live ones indexable", () => {
    for (const url of ["/decisions/", "/questions/", "/promises/"]) assert.equal(page(url).noindex, true, url);
    assert.equal(page("/topics/zz-full/").noindex, false);
    assert.equal(page("/topics/").noindex, false);
  });

  it("drops empty lines from a card", () => {
    // the person's 2027 role is empty, so the card has just the seat line
    assert.deepEqual(page("/who-decides/").cards["person:zzp"].lines, ["D-District 9, Salem"]);
  });
});

describe("finish: terms on this page", () => {
  const ctx = { entities: {}, topicOrder: [], start: "", gitDate: () => "", visuals: {} };
  const term = (t) => ({ term: t, kind: "term", definition: "A term.", tooltip: "A term." });
  // a page with n terms, named "Term A", "Term B" and so on (alphabetical, so the order they sit in is the order they list)
  const aside = (n, names) => {
    const p = new Page(ctx, "numbers", "/numbers/", "Numbers");
    p.body = "<h1>Numbers</h1><p>text</p>";
    p.sourceFile = "f.md";
    for (const t of names || Array.from({ length: n }, (_, i) => `Term ${String.fromCharCode(65 + i)}`))
      p.terms.add(term(t));
    const all = new Page(ctx, "visuals", "/visuals/", "Charts and diagrams");
    all.body = "";
    all.sourceFile = "f.md";
    finish(ctx, [p, all]);
    return p.aside;
  };
  const items = (html) => [...html.matchAll(/<li><a href="\/glossary\/([\w-]+)\//g)].map((m) => m[1]);

  it("lists ten terms with no 'See more' box", () => {
    const a = aside(10);
    assert.equal(items(a).length, 10);
    assert.ok(!a.includes("read-more"));
  });
  it("lists the first ten of eleven terms and puts the eleventh behind 'See 1 more'", () => {
    const a = aside(11);
    const [shown, more] = a.split('<details class="read-more">');
    assert.deepEqual(
      items(shown),
      "abcdefghij".split("").map((c) => `term-${c}`),
    );
    assert.ok(more.startsWith("<summary>See 1 more</summary>"));
    assert.deepEqual(items(more), ["term-k"]);
  });
  it("counts what is hidden past ten", () => assert.ok(aside(13).includes("<summary>See 3 more</summary>")));
  it("sorts terms alphabetically without regard to case", () =>
    assert.deepEqual(items(aside(0, ["banana", "Apple", "cherry"])), ["apple", "banana", "cherry"]));
  it("adds no box for a page with no terms", () => assert.ok(!aside(0).includes("Terms on this page")));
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

describe("numberTiles", () => {
  const section = (...rows) =>
    `## Derived figures\n\n| Figure | Value | Source |\n|---|---|---|\n${rows.join("\n")}\n\n## Next\n\nText.\n`;
  const row = (label, value, tag = "[DER:gap/a]") => `| ${label} | ${value} | ${tag} |`;

  it("turns up to four short rows with a derived tag into tiles, keeping the text around them", () => {
    const text = section(row("**Gap**", "$5 million"), row("Total", "12%", "[DER:gap/b]"));
    assert.equal(
      numberTiles(text),
      '## Derived figures\n\n<ul class="tiles">' +
        '<li class="tile"><span class="tile-value">$5 million</span><span class="vh">: </span><span class="tile-label"><strong>Gap</strong></span> [DER:gap/a]</li>' +
        '<li class="tile"><span class="tile-value">12%</span><span class="vh">: </span><span class="tile-label">Total</span> [DER:gap/b]</li>' +
        "</ul>\n\n## Next\n\nText.\n",
    );
  });
  it("still makes tiles at four rows and a value of sixteen characters", () => {
    // "$1,234,567,890.1" is 16 characters
    const text = section(row("A", "$1,234,567,890.1"), row("B", "1"), row("C", "2"), row("D", "3"));
    assert.equal(numberTiles(text).match(/class="tile"/g).length, 4);
  });
  it("leaves the table at five rows", () => {
    const text = section(row("A", "1"), row("B", "2"), row("C", "3"), row("D", "4"), row("E", "5"));
    assert.equal(numberTiles(text), text);
  });
  it("leaves the table when a value is seventeen characters long", () => {
    const text = section(row("A", "$1,234,567,890.12"));
    assert.equal(numberTiles(text), text);
  });
  it("leaves the table when a row has no derived tag or no value", () => {
    const untagged = section(row("A", "1", "[SRC:a.pdf p.1]"));
    assert.equal(numberTiles(untagged), untagged);
    const empty = section(row("A", ""));
    assert.equal(numberTiles(empty), empty);
  });
  it("leaves the table when there is no Value column after the first", () => {
    const noValue = "## Derived figures\n\n| Figure | Amount | Source |\n|---|---|---|\n| A | 1 | [DER:a/b] |\n";
    assert.equal(numberTiles(noValue), noValue);
    const first = "## Derived figures\n\n| Value | Figure | Source |\n|---|---|---|\n| 1 | A | [DER:a/b] |\n";
    assert.equal(numberTiles(first), first);
  });
  it("leaves a section with a header and no rows, and a text with no such section", () => {
    const empty = "## Derived figures\n\n| Figure | Value | Source |\n|---|---|---|\n";
    assert.equal(numberTiles(empty), empty);
    assert.equal(
      numberTiles("## Other\n\n| A | Value |\n|---|---|\n| x | 1 |\n"),
      "## Other\n\n| A | Value |\n|---|---|\n| x | 1 |\n",
    );
  });
});
