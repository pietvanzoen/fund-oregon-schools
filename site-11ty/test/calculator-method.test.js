// The formula calculator's method page (src/_includes/archive/pages/calculator-method.js): the column list's coverage
// check and the Changes list, on small fixtures with hand-worked results.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculatorChanges,
  columnProblems,
  exampleSentence,
} from "../src/_includes/archive/pages/calculator-method.js";

describe("columnProblems", () => {
  const notes = { "a.csv": { x: "The x.", y: "The y." }, "b.csv": { id: "The id." } };
  it("is empty when every header has a description and every description a header", () =>
    assert.deepEqual(columnProblems(notes, { "a.csv": ["x", "y"], "b.csv": ["id"] }), []));
  it("names a header with no description", () =>
    assert.deepEqual(columnProblems(notes, { "a.csv": ["x", "y", "z"], "b.csv": ["id"] }), [
      "a.csv: column z has no description",
    ]));
  it("names a description with no header, so a renamed column can't leave a stale one", () =>
    assert.deepEqual(columnProblems(notes, { "a.csv": ["x"], "b.csv": ["id"] }), [
      "a.csv: described column y isn't in the file",
    ]));
  it("names a file with no descriptions", () =>
    assert.deepEqual(columnProblems(notes, { "a.csv": ["x", "y"], "b.csv": ["id"], "c.csv": ["q"] }), [
      "c.csv: column q has no description",
    ]));
  it("names a described file that isn't listed", () =>
    assert.deepEqual(columnProblems(notes, { "a.csv": ["x", "y"] }), ["b.csv: described, but no such file is listed"]));
});

describe("calculatorChanges", () => {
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
      calculatorChanges(rows).map((r) => r.date + (r.pr || "-")),
      ["2026-12-18-", "2026-12-18510", "2026-12-09389"],
    ));
});

describe("exampleSentence", () => {
  it("works one district's grant out from its figures, as Molalla River SD 35 prints them", () =>
    assert.equal(
      exampleSentence(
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
      "Molalla River SD 35 at current law works out as 3,002.2175 × $4,458.25 × 2.586196751366 = $34,615,302.58, plus $2,240,000.00, less $12,085,451.76, = $24,769,850.82.",
    ));
});
