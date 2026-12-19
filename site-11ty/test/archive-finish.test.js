// The layout pass (src/_includes/archive/finish.js): backlinks and the charts-and-diagrams list, on a six-page fixture.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findBackLink, updatePages } from "../src/_includes/archive/finish.js";
import { Page } from "../src/_includes/archive/page.js";

// topic:b comes before topic:a in the topic list, though "Topic A" sorts first by title
const ctx = {
  entities: {},
  topicOrder: ["topic:b", "topic:a"],
  start: "Intro <!-- site: visual w --> end",
  gitDate: () => "",
  visuals: {
    v: { id: "v", title: "Vee", description: "dv" },
    w: { id: "w", title: "Dub", description: "dw" },
    x: { id: "x", title: "Ex", description: "dx" },
  },
};
const page = (id, title, refs = []) => {
  const p = new Page(ctx, id, `/${id.replace(":", "/")}/`, title);
  p.refs = new Set(refs);
  p.body = `<h1>${title}</h1><h2 id="s">Section</h2><p>text</p>`;
  p.sourceFile = "f.md";
  return p;
};
const build = () => {
  const pages = [
    page("topic:a", "Topic A", ["topic:a", "topic:b", "visual:v"]),
    page("topic:b", "Topic B", ["topic:b", "visual:v", "glossary:t"]),
    page("guide:g", "AAA guide", ["visual:v", "glossary:t"]),
    ...["v", "w", "x"].map((id) => page(`visual:${id}`, ctx.visuals[id].title)),
    page("visuals", "Charts and diagrams"),
    page("glossary:t", "Term T"),
    page("numbers", "The numbers", ["glossary:t"]),
    page("person:p", "A person", ["glossary:t"]),
    Object.assign(page("retired", "Retired", ["topic:a"]), { noindex: true }),
  ];
  updatePages(ctx, pages);
  return Object.fromEntries(pages.map((p) => [p.id, p]));
};
const ids = (p) => p.backlinks.map((b) => b.id).sort();

describe("backlinks", () => {
  const pages = build();
  it("lists a page that refs another, never the page itself", () => {
    assert.deepEqual(ids(pages["topic:b"]), ["topic:a"]);
    assert.deepEqual(ids(pages["topic:a"]), []);
  });
  it("doesn't list a noindex stub as a related page", () =>
    assert.ok(!ids(pages["topic:a"]).includes("retired") && !ids(pages["topic:b"]).includes("retired")));
  it("lists every page that shows a visual", () =>
    assert.deepEqual(ids(pages["visual:v"]), ["guide:g", "topic:a", "topic:b"]));
  it("gives a visual on the start page a Start here backlink", () =>
    assert.deepEqual(pages["visual:w"].backlinks, [{ id: "home", url: "/", title: "Start here" }]));
});

describe("chart grouping", () => {
  const html = build().visuals.body;
  const heads = [...html.matchAll(/<h2>(.*?)<\/h2>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
  it("puts a visual under the first topic in topic order, ahead of a guide that shows it", () => {
    assert.equal(heads[0], "On Topic B");
    assert.match(
      html,
      /^<h2>On <a href="\/topic\/b\/">Topic B<\/a><\/h2><ul class="topic-list box"><li><a class="list-link" href="\/visuals\/v\/"/,
    );
  });
  it("puts a visual with no topic or guide under other pages, then unshown ones last", () =>
    assert.deepEqual(heads, ["On Topic B", "On Start here", "Not on a page yet"]));
  it("lists the unshown visual under Not on a page yet", () =>
    assert.ok(html.split("<h2>Not on a page yet</h2>")[1].includes('href="/visuals/x/"')));
});

describe("related pages on a term's page", () => {
  const aside = build()["glossary:t"].aside;
  it("groups them by kind, topics first, other pages last", () =>
    assert.deepEqual(
      [...aside.matchAll(/<h3 class="side-k">(.*?)<\/h3>/g)].map((m) => m[1]),
      ["Topics", "Guides", "People", "Other pages"],
    ));
  it("puts each page under its kind", () =>
    assert.match(aside, /People<\/h3><ul class="side-list"><li><a[^>]+href="\/person\/p\/"/));
});

describe("updatePages: terms on this page", () => {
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
    updatePages(ctx, [p, all]);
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

describe("a topic with no sections", () => {
  it("throws, naming the topic file", () => {
    const p = page("topic:a", "Topic A");
    p.body = "<h1>Topic A</h1><p>no sections</p>";
    p.sourceFile = "analysis/topics/a.md";
    assert.throws(
      () => updatePages({ ...ctx, visuals: {} }, [p, page("visuals", "Charts and diagrams")]),
      /analysis\/topics\/a\.md: no ## section/,
    );
  });
});

describe("findBackLink", () => {
  it("names the list a page belongs to", () => {
    assert.deepEqual(findBackLink({ id: "person:x" }, false), ["Who decides", "/who-decides/"]);
    assert.deepEqual(findBackLink({ id: "glossary:x" }, false), ["Glossary", "/glossary/"]);
    assert.deepEqual(findBackLink({ id: "visual:x" }, false), ["Charts and diagrams", "/visuals/"]);
    assert.deepEqual(findBackLink({ id: "guide:x" }, true), ["Guides", "/guides/"]);
  });
  it("has none for other pages", () => {
    assert.equal(findBackLink({ id: "topic:x" }, false), null);
  });
});
