// The calendar's lane packing, on hand-placed stretches (in % of the plot width).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeRows } from "../src/_includes/archive/visuals/calendar.js";

describe("computeRows", () => {
  it("keeps stretches that don't overlap in one row", () => {
    // 0-10 ends before 10-20 starts (touching is free), which ends before 30-40
    assert.deepEqual(
      computeRows([
        { lo: 0, hi: 10 },
        { lo: 10, hi: 20 },
        { lo: 30, hi: 40 },
      ]),
      { rowOf: [0, 0, 0], rows: 1 },
    );
  });
  it("moves an overlapping stretch to the next row", () => {
    // 5-25 overlaps 0-10, so row 1; 12-30 overlaps 5-25 (row 1) but row 0 is free from 10
    assert.deepEqual(
      computeRows([
        { lo: 0, hi: 10 },
        { lo: 5, hi: 25 },
        { lo: 12, hi: 30 },
      ]),
      { rowOf: [0, 1, 0], rows: 2 },
    );
  });
  it("opens a third row when two are taken", () => {
    assert.deepEqual(
      computeRows([
        { lo: 0, hi: 50 },
        { lo: 10, hi: 50 },
        { lo: 20, hi: 30 },
      ]),
      { rowOf: [0, 1, 2], rows: 3 },
    );
  });
  it("has no rows for no stretches", () => {
    assert.deepEqual(computeRows([]), { rowOf: [], rows: 0 });
  });
});
