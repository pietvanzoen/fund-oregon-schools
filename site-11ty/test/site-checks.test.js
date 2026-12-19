import assert from "node:assert/strict";
import { test } from "node:test";
import { NOINDEX, SITE } from "../src/_includes/site.js";
import {
  encodeContact,
  findBrokenAnchors,
  findBrokenLinks,
  findMetaProblems,
  patchPagefindJs,
  toRelativeLinks,
} from "../src/_includes/site-checks.js";

const files = new Set(["index.html", "topics/index.html", "topics/a/index.html", "assets/site.css", "og/index.png"]);

test("findBrokenLinks: resolves root and relative links, skips outside links and #hashes", () => {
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
  assert.deepEqual(findBrokenLinks([{ path: "topics/index.html", html }], files, { cards: false }), [
    "topics/index.html -> /missing/",
    "topics/index.html -> b.html",
  ]);
});

test("findBrokenLinks: checks og:image only when cards are drawn, by its path under SITE", () => {
  const html = `<meta property="og:image" content="${SITE}/og/topics.png"><meta property="og:image" content="${SITE}/og/index.png">`;
  const pages = [{ path: "index.html", html }];
  assert.deepEqual(findBrokenLinks(pages, files, { cards: false }), []);
  // only the first og:image loses SITE, as there is one per page; the second stays a full address and is skipped
  assert.deepEqual(findBrokenLinks(pages, files, { cards: true }), ["index.html -> /og/topics.png"]);
});

test("findMetaProblems: none when every indexable page has its own title and description", () => {
  const page = (path, t, d) => ({ path, html: `<title>${t}</title><meta name="description" content="${d}">` });
  assert.deepEqual(findMetaProblems([page("a.html", "A", "about a"), page("b.html", "B", "about b")]), []);
});

test("findMetaProblems: a page with no description, and a title two pages share; noindex pages skipped", () => {
  const pages = [
    { path: "a.html", html: '<title>Same</title><meta name="description" content="about a">' },
    { path: "b.html", html: "<title>Same</title>" },
    { path: "c.html", html: `<title>Same</title>${NOINDEX}` },
  ];
  assert.deepEqual(findMetaProblems(pages), [
    "Pages with no meta description:\n  b.html",
    'Titles or descriptions used on more than one page:\n  "Same": a.html, b.html',
  ]);
});

test("toRelativeLinks: root links climb to the site root and name index.html", () => {
  const html = '<a href="/">h</a><a href="/topics/#x">t</a><img src="/assets/a.png"><a href="//cdn.example.org/">c</a>';
  assert.equal(
    toRelativeLinks(html, "/topics/a/"),
    '<a href="../../index.html">h</a><a href="../../topics/index.html#x">t</a><img src="../../assets/a.png"><a href="//cdn.example.org/">c</a>',
  );
  // a file URL sits at its folder's depth; the home page links from ./
  assert.equal(toRelativeLinks('<form action="/search/">', "/404.html"), '<form action="./search/index.html">');
  assert.equal(toRelativeLinks('<a href="/about/">', "/"), '<a href="./about/index.html">');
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

test("findBrokenAnchors: a #fragment must be an id on the page it points to, on this page or another", () => {
  const pages = [
    {
      path: "tools/a/index.html",
      html: [
        '<h2 id="here">h</h2>',
        '<a href="#here">ok</a>',
        '<a href="#gone">same page, no id</a>',
        '<a href="/tools/b/#there">ok</a>',
        '<a href="/tools/b/#nowhere">other page, no id</a>',
        '<a href="../b/index.html#there">relative, ok</a>',
        '<a href="../b/#nope">relative, no id</a>',
        '<a href="#top">top</a>',
        '<a href="https://example.org/x#frag">outside</a>',
        '<a href="/missing/#x">no page: brokenLinks reports it</a>',
      ].join(""),
    },
    { path: "tools/b/index.html", html: '<h3 id="there">t</h3>' },
  ];
  assert.deepEqual(findBrokenAnchors(pages), [
    "tools/a/index.html -> #gone",
    "tools/a/index.html -> /tools/b/#nowhere",
    "tools/a/index.html -> ../b/#nope",
  ]);
});
