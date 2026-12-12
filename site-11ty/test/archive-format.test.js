// The build's text and number formatters (src/_includes/archive/format.js), on hand-worked values.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  apDate,
  apMonth,
  barMoney,
  clip,
  money,
  plain,
  plainNum,
  slug,
  termSlug,
  thousands,
} from "../src/_includes/archive/format.js";

describe("dates in AP style", () => {
  it("abbreviates long months and keeps short ones", () => {
    assert.equal(apDate("2026-09-05"), "Sept. 5, 2026");
    assert.equal(apDate("2026-03-02", "04"), "March 2-4, 2026");
  });
  it("spells out a month on its own", () => assert.equal(apMonth("2026-08-15"), "August 2026"));
});

describe("text", () => {
  it("slugs a heading as Python-Markdown does", () =>
    assert.equal(slug("The <em>QEM</em> gap: 2027&#39;s"), "the-qem-gap-2027s"));
  it("slugs a glossary term", () => assert.equal(termSlug("Common School Fund (CSF)"), "common-school-fund-csf"));
  it("clips at a word and leaves short text alone", () => {
    assert.equal(clip("one two three", 9), "one two…");
    assert.equal(clip("one two", 9), "one two");
  });
  it("drops tags, code marks, links and emphasis", () =>
    assert.equal(plain("**Cut** by `x.md` [the link](u) [SRC:a.pdf p.1]."), "Cut by x.md the link."));
});

describe("numbers", () => {
  it("adds thousands separators to the whole part only", () =>
    assert.equal(thousands("-1234567.891"), "-1,234,567.891"));
  it("writes a row's value in its unit", () => {
    assert.equal(money({ value: "1234.5", unit: "$M" }), "$1,234.5 million");
    assert.equal(money({ value: "9.25", unit: "$B" }), "$9.25 billion");
    assert.equal(money({ value: "12", unit: "%" }), "12%");
    assert.equal(money({ value: "5000", unit: "$" }), "$5,000");
  });
  it("shows whole dollars from $1 million as millions on a bar", () => {
    assert.equal(barMoney({ value: "184900000", unit: "$" }), "$184.9 million");
    assert.equal(barMoney({ value: "184900000", unit: "$" }, true), "$185 million");
    assert.equal(barMoney({ value: "999999", unit: "$" }), "$999,999");
  });
  it("keeps a value's own decimals", () => assert.equal(plainNum("1234.50"), "1,234.50"));
});
