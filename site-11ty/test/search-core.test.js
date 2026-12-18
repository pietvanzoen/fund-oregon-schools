// The search page's functional core (#486, #487): kinds, filters, counts, the status sentence and each result
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  countByKind,
  filterDocs,
  KINDS,
  kindOf,
  knownKind,
  pageKind,
  resultHtml,
  statusText,
} from "../src/assets/search-core.js";

const doc = (kind, extra = {}) => ({
  filters: kind ? { kind: [kind] } : {},
  meta: { title: "T" },
  excerpt: "",
  url: "/x/",
  ...extra,
});

describe("KINDS and pageKind", () => {
  it("lists the four kinds with their pill labels", () =>
    assert.deepEqual(
      KINDS.map(([k, label]) => `${k}:${label}`),
      ["Guide:Guides", "Topic:Topics", "Person:People", "Term:Terms"],
    ));
  it("names a page's kind from its id", () => {
    assert.equal(pageKind("guide:start"), "Guide");
    assert.equal(pageKind("topic:qem"), "Topic");
    assert.equal(pageKind("person:kotek"), "Person");
    assert.equal(pageKind("glossary:adm"), "Term");
  });
  it("gives lists and one-off pages no kind", () => {
    assert.equal(pageKind("glossary"), "");
    assert.equal(pageKind("quotes"), "");
    assert.equal(pageKind("visual:sankey"), "");
  });
});

describe("knownKind", () => {
  const kinds = ["", "Guide", "Topic"];
  it("keeps a kind that has a filter", () => assert.equal(knownKind("Topic", kinds), "Topic"));
  it("drops an unknown kind, so the search runs over all kinds", () => assert.equal(knownKind("Foo", kinds), ""));
  it("keeps all kinds (the All pill)", () => assert.equal(knownKind("", kinds), ""));
  it("treats a missing kind as all", () => assert.equal(knownKind(null, kinds), ""));
});

describe("kindOf, countByKind and filterDocs", () => {
  const docs = [doc("Topic"), doc("Topic"), doc("Term"), doc("")];
  it("reads a result's kind, or none", () => {
    assert.equal(kindOf(docs[2]), "Term");
    assert.equal(kindOf(docs[3]), "");
  });
  it("counts each pill's results; All counts every one", () =>
    assert.deepEqual(countByKind(docs, ["", "Guide", "Topic", "Term"]), { "": 4, Guide: 0, Topic: 2, Term: 1 }));
  it("keeps every result for All", () => assert.equal(filterDocs(docs, "").length, 4));
  it("keeps one kind", () => assert.deepEqual(filterDocs(docs, "Term"), [docs[2]]));
});

describe("statusText", () => {
  it("counts one result", () => assert.equal(statusText(1, "esf", ""), '1 result for "esf"'));
  it("counts several", () => assert.equal(statusText(3, "esf", ""), '3 results for "esf"'));
  it("counts none", () => assert.equal(statusText(0, "esf", ""), '0 results for "esf"'));
  it("names the filter in lower case", () =>
    assert.equal(statusText(2, "qem", "Topics"), '2 results for "qem" in topics'));
});

describe("resultHtml", () => {
  it("shows the kind, the linked title and the page's own line, escaped", () =>
    assert.equal(
      resultHtml(doc("Person", { meta: { title: "A & B", line: "Governor <2023>" } }), "/people/a/"),
      '<li class="box result"><p class="result-kind"><svg class="i" aria-hidden="true" focusable="false"><use href="#i-person"/></svg>Person</p>' +
        '<h2><a href="/people/a/">A &#38; B</a></h2><p class="result-line muted">Governor &#60;2023&#62;</p></li>',
    ));
  it("falls back to Pagefind's excerpt, keeping only its marks", () =>
    assert.equal(
      resultHtml(doc("Term", { excerpt: '<b>the</b> <mark>fund</mark> <a href="x">x</a>' }), "u"),
      '<li class="box result"><p class="result-kind"><svg class="i" aria-hidden="true" focusable="false"><use href="#i-term"/></svg>Term</p>' +
        '<h2><a href="u">T</a></h2><p class="result-line">the <mark>fund</mark> x</p></li>',
    ));
  it("calls a result with no kind a page, with the topic icon", () =>
    assert.match(resultHtml(doc(""), "u"), /<use href="#i-topic"\/><\/svg>Page<\/p>/));
});
