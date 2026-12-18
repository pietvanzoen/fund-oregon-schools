import assert from "node:assert/strict";
import { test } from "node:test";
import { NOINDEX, SITE } from "../src/_includes/site.js";
import {
  brokenLinks,
  encodeContact,
  metaProblems,
  patchPagefindJs,
  relativeLinks,
} from "../src/_includes/site-checks.js";

const files = new Set(["index.html", "topics/index.html", "topics/a/index.html", "assets/site.css", "og/index.png"]);

test("brokenLinks: resolves root and relative links, skips outside links and #hashes", () => {
  const html = [
    '<a href="/topics/">',
    '<a href="/topics/a/#x">',
    '<a href="../">',
    '<a href="a/">',
    '<a href="/assets/site.css">',
    '<a href="https://example.org/x">',
    '<a href="mailto:x@example.org">',
    '<a href="webcal://example.org/a.ics">',
    '<a href="//cdn.example.org/y">',
    '<a href="#top">',
    '<a href="/missing/">',
    '<a href="b.html">',
  ].join("");
  assert.deepEqual(brokenLinks([{ path: "topics/index.html", html }], files, { cards: false }), [
    "topics/index.html -> /missing/",
    "topics/index.html -> b.html",
  ]);
});

test("brokenLinks: checks og:image only when cards are drawn, by its path under SITE", () => {
  const html = `<meta property="og:image" content="${SITE}/og/topics.png"><meta property="og:image" content="${SITE}/og/index.png">`;
  const pages = [{ path: "index.html", html }];
  assert.deepEqual(brokenLinks(pages, files, { cards: false }), []);
  // only the first og:image loses SITE, as there is one per page; the second stays a full address and is skipped
  assert.deepEqual(brokenLinks(pages, files, { cards: true }), ["index.html -> /og/topics.png"]);
});

test("metaProblems: none when every indexable page has its own title and description", () => {
  const page = (path, t, d) => ({ path, html: `<title>${t}</title><meta name="description" content="${d}">` });
  assert.deepEqual(metaProblems([page("a.html", "A", "about a"), page("b.html", "B", "about b")]), []);
});

test("metaProblems: a page with no description, and a title two pages share; noindex pages skipped", () => {
  const pages = [
    { path: "a.html", html: '<title>Same</title><meta name="description" content="about a">' },
    { path: "b.html", html: "<title>Same</title>" },
    { path: "c.html", html: `<title>Same</title>${NOINDEX}` },
  ];
  assert.deepEqual(metaProblems(pages), [
    "Pages with no meta description:\n  b.html",
    'Titles or descriptions used on more than one page:\n  "Same": a.html, b.html',
  ]);
});

test("relativeLinks: root links climb to the site root and name index.html", () => {
  const html = '<a href="/">h</a><a href="/topics/#x">t</a><img src="/assets/a.png"><a href="//cdn.example.org/">c</a>';
  assert.equal(
    relativeLinks(html, "/topics/a/"),
    '<a href="../../index.html">h</a><a href="../../topics/index.html#x">t</a><img src="../../assets/a.png"><a href="//cdn.example.org/">c</a>',
  );
  // a file URL sits at its folder's depth; the home page links from ./
  assert.equal(relativeLinks('<form action="/search/">', "/404.html"), '<form action="./search/index.html">');
  assert.equal(relativeLinks('<a href="/about/">', "/"), '<a href="./about/index.html">');
});

test("patchPagefindJs: renames the data file paths to .wasm, and fails when there are none", () => {
  assert.equal(
    patchPagefindJs("a.pf_meta` b.pf_fragment` c.pagefind` d.pf_other`", "pagefind.js"),
    "a.pf_meta.wasm` b.pf_fragment.wasm` c.pagefind.wasm` d.pf_other`",
  );
  assert.throws(() => patchPagefindJs("nothing here", "pagefind.js"), /no Pagefind paths to patch in pagefind\.js/);
});

test("encodeContact: writes each character of the address as an entity, mailto: stays literal", () => {
  assert.equal(
    encodeContact('<a href="mailto:a@b.c">a@b.c</a>', "a@b.c"),
    '<a href="mailto:&#97;&#64;&#98;&#46;&#99;">&#97;&#64;&#98;&#46;&#99;</a>',
  );
});
