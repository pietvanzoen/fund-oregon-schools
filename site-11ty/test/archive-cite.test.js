// Citation chip cards (src/_includes/archive/cite.js), on a small fixture archive with hand-worked results.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCiteCard, formatShortTitle } from "../src/_includes/archive/cite.js";
import { BLOB } from "../src/_includes/site.js";

const ctx = {
  srcInfo: {
    "a/report.pdf": { title: "Report", date: "2026-01-02", url: "https://x.gov/report.pdf", copy: "https://c/r.pdf" },
    "a/page.html": { title: "Page", url: "https://x.gov/page" },
    "v/hearing.mp4": { title: "Hearing", url: "https://www.youtube.com/watch?v=abc" },
    "v/other.mp4": { title: "Other", url: "https://vimeo.com/1" },
  },
  news: { n1: { title: "Story", outlet: "The Oregonian/OregonLive", date: "2026-03-04", url: "https://n/1" } },
  derived: {
    "d/a": { id: "a", kind: "sum", label: "Total", method: "add" },
    "d/b": { id: "b", kind: "est", label: "Guess" },
  },
};

describe("SRC", () => {
  it("links a PDF page and names it in the chip", () => {
    const c = buildCiteCard(ctx, "SRC", "a/report.pdf p.7");
    assert.equal(c.url, "https://x.gov/report.pdf#page=7");
    assert.equal(c.chip, "Report, p.7");
  });
  it("adds no #page to a non-PDF", () =>
    assert.equal(buildCiteCard(ctx, "SRC", "a/page.html p.3").url, "https://x.gov/page"));
  it("falls back to the archived copy on GitHub for an unknown path", () => {
    const c = buildCiteCard(ctx, "SRC", "z/none.pdf");
    assert.equal(c.url, `${BLOB}sources/z/none.pdf`);
    assert.equal(c.title, "none.pdf");
  });
});

it("names a NEWS chip for the outlet before any slash", () =>
  assert.equal(buildCiteCard(ctx, "NEWS", "n1").chip, "The Oregonian"));

describe("DER", () => {
  it("calls an estimate an estimate", () => {
    const c = buildCiteCard(ctx, "DER", "d/b");
    assert.deepEqual([c.kind, c.chip], ["Our estimate", "estimate"]);
  });
  it("calls anything else a calculation", () => {
    const c = buildCiteCard(ctx, "DER", "d/a");
    assert.deepEqual([c.kind, c.chip], ["Our calculation", "sum"]);
  });
});

describe("VID", () => {
  it("opens YouTube at the cited second: 1:02:03 is 3723", () =>
    assert.equal(buildCiteCard(ctx, "VID", "v/hearing@1:02:03").url, "https://www.youtube.com/watch?v=abc&t=3723"));
  it("gives another player no time", () =>
    assert.equal(buildCiteCard(ctx, "VID", "v/other@1:02:03").url, "https://vimeo.com/1"));
});

describe("formatShortTitle", () => {
  it("cuts at ' ('", () => assert.equal(formatShortTitle("Budget report (final)"), "Budget report"));
  it("cuts at ': ' when the head is 8 characters or more", () =>
    assert.equal(formatShortTitle("Long enough: and a subtitle"), "Long enough"));
  it("keeps a short head's subtitle", () =>
    assert.equal(formatShortTitle("Short: and a subtitle"), "Short: and a subtitle"));
  it("cuts at 48 characters on a word", () => {
    // ten "abcde" words are 59 characters; the first 46 end inside the 8th word, so that word is dropped, leaving seven
    assert.equal(formatShortTitle("abcde ".repeat(10).trim()), `${"abcde ".repeat(7).trim()}…`);
  });
});
