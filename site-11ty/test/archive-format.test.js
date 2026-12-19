// The build's text and number formatters (src/_includes/archive/format.js), on hand-worked values.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeNiceScale,
  escapeRegex,
  formatAmount,
  formatApDate,
  formatApMonth,
  formatMoney,
  formatPlainNumber,
  formatThousands,
  TAG_RE,
  toLocalDate,
  toPlainText,
  toSlug,
  toTermSlug,
  truncate,
} from "../src/_includes/archive/format.js";

describe("dates in AP style", () => {
  it("abbreviates long months and keeps short ones", () => {
    assert.equal(formatApDate("2026-09-05"), "Sept. 5, 2026");
    assert.equal(formatApDate("2026-03-02", "04"), "March 2-4, 2026");
    assert.equal(formatApDate("2026-03-02", "03-04"), "March 2-4, 2026");
    assert.equal(formatApDate("2026-08-30", "09-02"), "Aug. 30-Sept. 2, 2026");
    assert.equal(formatApDate("2026-12-30", "01-02"), "Dec. 30, 2026-Jan. 2, 2027");
  });
  it("spells out a month on its own", () => assert.equal(formatApMonth("2026-08-15"), "August 2026"));
});

describe("text", () => {
  it("slugs a heading as Python-Markdown does", () =>
    assert.equal(toSlug("The <em>QEM</em> gap: 2027&#39;s"), "the-qem-gap-2027s"));
  it("slugs a glossary term", () => assert.equal(toTermSlug("Common School Fund (CSF)"), "common-school-fund-csf"));
  it("clips at a word and leaves short text alone", () => {
    assert.equal(truncate("one two three", 9), "one two…");
    assert.equal(truncate("one two", 9), "one two");
  });
  it("drops tags, code marks, links and emphasis", () =>
    assert.equal(toPlainText("**Cut** by `x.md` [the link](u) [SRC:a.pdf p.1]."), "Cut by x.md the link."));
});

describe("numbers", () => {
  it("adds thousands separators to the whole part only", () =>
    assert.equal(formatThousands("-1234567.891"), "-1,234,567.891"));
  it("writes a row's value in its unit", () => {
    assert.equal(formatMoney({ value: "1234.5", unit: "$M" }), "$1,234.5 million");
    assert.equal(formatMoney({ value: "9.25", unit: "$B" }), "$9.25 billion");
    assert.equal(formatMoney({ value: "12", unit: "%" }), "12%");
    assert.equal(formatMoney({ value: "5000", unit: "$" }), "$5,000");
  });
  it("shows whole dollars from $1 million as millions on a bar", () => {
    assert.equal(formatAmount("184900000", "$", "bar"), "$184.9 million");
    assert.equal(formatAmount("184900000", "$", "step"), "$185 million");
    assert.equal(formatAmount("999999", "$", "bar"), "$999,999");
  });
  it("keeps a value's own decimals", () => assert.equal(formatPlainNumber("1234.50"), "1,234.50"));
  it("puts thousands separators in millions on a bar", () =>
    assert.equal(formatAmount("1500000000", "$", "bar"), "$1,500.0 million"));
  it("writes a negative figure with a minus sign before the $", () => {
    assert.equal(formatMoney({ value: "-2.5", unit: "$M" }), "−$2.5 million");
    assert.equal(formatAmount("-2500000", "$", "bar"), "−$2.5 million");
    assert.equal(formatMoney({ value: "-2.5", unit: "%" }), "−2.5%");
  });
});

describe("computeNiceScale", () => {
  // a step of 1, 2 or 5 times a power of ten, at most `lines` steps, the scale ending on a step
  it("picks the smallest round step that fits", () => {
    // 9 lines over 870: 870 / 9 = 96.7, so a step of 100 and a top of 900
    assert.deepEqual(computeNiceScale([870, 10], 9, "x"), { step: 100, top: 900 });
    // 5 lines over 31: 6.2, so a step of 10 and a top of 40
    assert.deepEqual(computeNiceScale([31], 5, "x"), { step: 10, top: 40 });
  });
  it("keeps a tiny step a round number", () =>
    // 9 lines over 0.0004: 0.0000444, so a step of 0.00005 and a top of 0.0004 (8 steps)
    assert.deepEqual(computeNiceScale([0.0004], 9, "x"), { step: 0.00005, top: 0.0004 }));
  it("throws, naming the visual, on no data, all zeros or a negative value", () => {
    assert.throws(() => computeNiceScale([], 9, "analysis/visuals/v.json"), /v\.json: no value above 0 to scale/);
    assert.throws(() => computeNiceScale([0, 0], 9, "analysis/visuals/v.json"), /v\.json: no value above 0 to scale/);
    assert.throws(() => computeNiceScale([5, -1], 9, "analysis/visuals/v.json"), /v\.json: -1 is below 0/);
  });
});

describe("toLocalDate", () => {
  it("takes the date in Pacific time, not UTC", () => {
    // 1 a.m. UTC on Dec. 18 is 5 p.m. on Dec. 17 in Portland
    assert.equal(toLocalDate(new Date("2026-12-18T01:00:00Z")), "2026-12-17");
    assert.equal(toLocalDate(new Date("2026-12-18T09:00:00Z")), "2026-12-18");
  });
});

describe("formatAmount for a sankey", () => {
  it("writes a node's $M amount in billions from $1 billion, else millions to one decimal at most", () => {
    assert.equal(formatAmount(9869, "$M", "node"), "$9.9 billion");
    assert.equal(formatAmount(999.95, "$M", "node"), "$1.0 billion");
    assert.equal(formatAmount(43.6, "$M", "node"), "$43.6 million");
    assert.equal(formatAmount(30, "$M", "node"), "$30 million");
  });
  it("writes a table's $M amount to one decimal of millions", () =>
    assert.equal(formatAmount(1109.828, "$M", "table"), "$1,109.8 million"));
});

describe("patterns", () => {
  it("finds every citation tag and nothing else", () =>
    assert.deepEqual("a [SRC:x.pdf p.2] b [DER:f] [X:no] [NEWS:n1]".match(TAG_RE), [
      "[SRC:x.pdf p.2]",
      "[DER:f]",
      "[NEWS:n1]",
    ]));
  it("escapes text to match it literally", () =>
    assert.ok(new RegExp(`^${escapeRegex("a.b (c)* $1")}$`).test("a.b (c)* $1")));
});
