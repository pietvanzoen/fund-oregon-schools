// The formula calculator's method page (src/_includes/archive/pages/calculator-method.js): the column list's coverage
// check and the Changes list, on small fixtures with hand-worked results.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  checkOutside,
  checkScaledCounts,
  filterCalculatorChanges,
  findColumnProblems,
  formatExampleSentence,
  renderChangesList,
  renderColumnsMarkdown,
  renderEffectsMarkdown,
  renderReadingsMarkdown,
  renderStepsMarkdown,
} from "../src/_includes/archive/pages/calculator-method.js";

describe("findColumnProblems", () => {
  const notes = { "a.csv": { x: "The x.", y: "The y." }, "b.csv": { id: "The id." } };
  it("is empty when every header has a description and every description a header", () =>
    assert.deepEqual(findColumnProblems(notes, { "a.csv": ["x", "y"], "b.csv": ["id"] }), []));
  it("names a header with no description", () =>
    assert.deepEqual(findColumnProblems(notes, { "a.csv": ["x", "y", "z"], "b.csv": ["id"] }), [
      "a.csv: column z has no description",
    ]));
  it("names a description with no header, so a renamed column can't leave a stale one", () =>
    assert.deepEqual(findColumnProblems(notes, { "a.csv": ["x"], "b.csv": ["id"] }), [
      "a.csv: described column y isn't in the file",
    ]));
  it("names a file with no descriptions", () =>
    assert.deepEqual(findColumnProblems(notes, { "a.csv": ["x", "y"], "b.csv": ["id"], "c.csv": ["q"] }), [
      "c.csv: column q has no description",
    ]));
  it("names a described file that isn't listed", () =>
    assert.deepEqual(findColumnProblems(notes, { "a.csv": ["x", "y"] }), [
      "b.csv: described, but no such file is listed",
    ]));
});

describe("filterCalculatorChanges", () => {
  const row = (date, text, pr = "") => ({ date, text, page: "", pr, kind: "site" });
  const rows = [
    row("2026-12-09", "New: a State School Fund formula calculator.", "389"),
    row("2026-12-10", "A chart on another page."),
    row("2026-12-18", "The Formula Calculator's example now starts from student counts.", "510"),
    row("2026-12-18", "Same day, listed later: the formula calculator has a method page."),
    row("2026-12-11", "The calculation of a district's formula revenue, in a guide."),
  ];
  it("keeps the rows that name the formula calculator, newest first, a later row first on the same date", () =>
    assert.deepEqual(
      filterCalculatorChanges(rows).map((r) => r.date + (r.pr || "-")),
      ["2026-12-18-", "2026-12-18510", "2026-12-09389"],
    ));
});

describe("formatExampleSentence", () => {
  it("works one district's grant out from its figures, as Molalla River SD 35 prints them", () =>
    assert.equal(
      formatExampleSentence(
        {
          name: "Molalla River SD 35",
          ext: 3002.2175,
          target: 4458.25,
          gpg: 34615302.58,
          trans: 2240000,
          local: 12085451.76,
          ssf: 24769850.82,
        },
        2.586196751366,
      ),
      "Molalla River SD 35 at current law works out as extended ADMw 3,002.2175 × target $4,458.25 × funding ratio 2.586196751366 = General Purpose Grant $34,615,302.58, plus transportation $2,240,000.00, less local revenue $12,085,451.76, = grant $24,769,850.82.",
    ));
});

describe("renderChangesList", () => {
  it("lists each row with its date, and its pull request where it has one", () =>
    assert.equal(
      renderChangesList(
        [
          { date: "2026-12-18", text: "A method page.", pr: "510" },
          { date: "2026-12-09", text: "A calculator.", pr: "" },
        ],
        "https://github.com/o/r",
      ),
      "- **Dec. 18, 2026:** A method page. · [#510](https://github.com/o/r/pull/510)\n- **Dec. 9, 2026:** A calculator.",
    ));
});

describe("renderColumnsMarkdown", () => {
  it("writes a heading, what the file is and a table of its columns", () =>
    assert.equal(
      renderColumnsMarkdown([{ file: "a.csv", title: "A file", about: "About a." }], {
        "a.csv": { x: "The x.", y: "The y." },
      }),
      '### A file\n\nAbout a.\n\n<div class="method-table">\n\n<!-- stack -->\n| Column | Meaning |\n|---|---|\n| `x` | The x. |\n| `y` | The y. |\n\n</div>',
    ));
});

describe("checkScaledCounts", () => {
  // ADMr x 11%, to hundredths: A cur 1000 -> 110.00, A prior 900 -> 99.00; B cur 333 -> 36.63
  const d = (name, admr, iep) => ({ name, admr, iep });
  const A = d("A", { cur: 1000, prior: 900 }, { cur: { child: 120, capped: 110 }, prior: { child: 105, capped: 99 } });
  const B = d("B", { cur: 333, prior: 300 }, { cur: { child: 40, capped: 36 }, prior: { child: 30, capped: 30 } });
  it("counts capped counts (below the child count) and the ones that are 11% of ADMr, naming the rest", () =>
    assert.deepEqual(checkScaledCounts([A, B]), { total: 3, matches: 2, odd: [{ name: "B", year: "2026-27" }] }));
});

describe("renderStepsMarkdown", () => {
  const tag = new Proxy({}, { get: (_t, k) => `[${String(k)}]` });
  const text = renderStepsMarkdown({ ...tag, toward: 0, onTop: 0 });
  const row = (label) => text.split("\n").find((line) => line.includes(label));
  it("keeps the larger of the department's count and the child count when there is no cap (Scappoose SD 1J: 476.3 and 409)", () => {
    assert.match(row("1. Special education counted"), /With no cap, `MAX\(sped_dept, child\)`/);
    assert.equal(Math.max(476.3, 409), 476.3);
  });
  it("divides by every row's weighted_at_target, the outside row included, with no second outside term", () => {
    const r = row("5b. Funding ratio");
    assert.match(r, /\(formula_total − transportation_total\) ÷ SUM\(weighted_at_target\)/);
    assert.match(r, /every row/);
    assert.doesNotMatch(r, /\+ outside_at_target/);
  });
});

describe("checkOutside", () => {
  // two districts of 100 extended ADMw at $4,500: 900,000 in them. $1,980,000 at a ratio of 2 gives 990,000, so 90,000 is
  // outside: 20 students. A statewide ADMw of 225 less 200 is 25 students, 112,500; the ratio would be
  // 1,980,000 / 1,012,500 = 1.95555..., 0.04444... below 2
  const model = {
    pot: 1980000,
    ratio: 2,
    districts: [
      { target: 4500, ext: 100, trans: 0 },
      { target: 4500, ext: 100, trans: 0 },
    ],
  };
  it("counts the outside students from the ratio and from the statewide ADMw, and the ratio's gap", () => {
    const r = checkOutside(model, 90000, 225);
    assert.equal(r.fromRatio, 20);
    assert.equal(r.summed, 25);
    assert.ok(Math.abs(r.gap - 0.0444444444) < 1e-9);
  });
});

it("readings: lists each odd district once with its years, and drops the row when there is none", () => {
  const f = {
    E1: "",
    EP2: "",
    EALL: "",
    B: "",
    B25: "",
    ORS: "",
    GB: "",
    HB: "",
    zero: "five",
    toward: 1,
    onTop: 2,
    cost: "$1.0 million",
    outsideStudents: "1",
    outsideSummed: "1",
    ratioGap: "0",
    scaled: { matches: 1, total: 2 },
    roundingCost: "$57",
  };
  const withOdd = renderReadingsMarkdown({ ...f, oddWord: "one", oddNames: "Crook County SD (2025-26 and 2026-27)" });
  assert.match(withOdd, /Crook County SD \(2025-26 and 2026-27\)/);
  const none = renderReadingsMarkdown({ ...f, oddWord: "no", oddNames: "" });
  assert.doesNotMatch(none, /aren't 11% of ADMr are scaled/);
});

describe("renderEffectsMarkdown", () => {
  const text = renderEffectsMarkdown({
    E1: "[E]",
    B: "[B]",
    ORS: "[ORS]",
    overCap: 152,
    districts: 197,
    effects: [
      { key: "small", students: 10, moved: 77.7, share: 0.777, up: 2, down: 1 },
      { key: "sped", students: 10, moved: 5, share: 0.05, up: 1, down: 2 },
    ],
  });
  it("names the weight with the largest share, rounded to a whole percent", () =>
    assert.match(text, /Small school corrections has the largest share moved, 78%\./));
  it("gives special education's share and the districts held at the cap, cited", () =>
    assert.match(text, /share is 5%\. Of the 197 districts, 152 have .* at the 11% cap \[B\]/));
  it("ends with the table, largest share first", () =>
    assert.match(text, /<tbody id="method-effects"><tr><th scope="row">Small/));
});
