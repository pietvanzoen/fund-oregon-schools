// The chart layout functions (src/_includes/archive/visuals/layout.js), on hand-worked values (#490).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildSankeyLayout,
  computeLineLabels,
  computeRingAngles,
  computeSpread,
  getTickClass,
  SANKEY,
} from "../src/_includes/archive/visuals/layout.js";

describe("computeRingAngles", () => {
  it("scales a ring to its own sum", () =>
    // 1, 1 and 2 of 4: a quarter, a quarter and a half of 360
    assert.deepEqual(computeRingAngles([1, 1, 2], "f"), [
      { from: 0, to: 90 },
      { from: 90, to: 180 },
      { from: 180, to: 360 },
    ]));
  it("throws on a ring with nothing in it", () =>
    assert.throws(() => computeRingAngles([0, 0], "p.json"), /p\.json: a ring adds up to 0/));
});

describe("getTickClass", () => {
  it("shows first, last and every point's tick on a short axis", () =>
    // 4 points: stride 1, every 1; points 1 and 2 are under 1.5 strides from an end, so ticks only
    assert.deepEqual(
      [0, 1, 2, 3].map((i) => getTickClass(i, 4)),
      ["first", "tick", "tick", "last"],
    ));
  it("labels every third point between the ends of a 10-point axis, the rest at article width only", () =>
    // 10 points: stride ceil(9/12) = 1, every = 1 * ceil(9/3/1) = 3; 3 and 6 show, 2, 4, 5 and 7 are minor;
    // 1 and 8 sit under 1.5 strides from an end
    assert.deepEqual(
      [...Array(10).keys()].map((i) => getTickClass(i, 10)),
      ["first", "tick", "minor", "", "minor", "minor", "", "minor", "tick", "last"],
    ));
});

describe("computeSpread", () => {
  it("pushes labels apart by gap and keeps the last above max", () =>
    // 10, 12 and 240 with a gap of 17: 12 moves to 27; 240 stays at max 240
    assert.deepEqual(
      computeSpread([{ y: 12 }, { y: 10 }, { y: 240 }], 240, 17).map((x) => x.y),
      [10, 27, 240],
    ));
  it("leaves its input as it was", () => {
    const items = [{ y: 5 }, { y: 1 }];
    computeSpread(items, 100, 10);
    assert.deepEqual(items, [{ y: 5 }, { y: 1 }]);
  });
});

describe("computeLineLabels", () => {
  it("puts each end label at its last point, in px, and pushes overlapping ones apart", () => {
    // a 200px plot; series A ends at 50% (100px), B at 52% (104px). Each one-line name is 2 lines with its value,
    // 32px tall, so they must sit (32 + 32) / 2 + 4 = 36px apart: B moves to 136
    const { ends } = computeLineLabels(
      [
        [10, 50],
        [20, 52],
      ],
      ["A", "B"],
      200,
    );
    assert.deepEqual(
      ends.map(({ j, i, y }) => [j, i, y]),
      [
        [0, 1, 100],
        [1, 1, 136],
      ],
    );
  });
  it("starts at the first point after a gap, and drops a start label over another line's first point", () => {
    // both start at index 0: A's point at 40px, B's at 50px; 17px apart, B's label moves to 57. A's point (40) is
    // 2-26px above B's label, so B's label would cover it and is dropped; A's label (40) has no point above it
    const { starts } = computeLineLabels(
      [
        [20, 30],
        [25, 30],
      ],
      ["A", "B"],
      200,
    );
    assert.deepEqual(
      starts.map(({ j }) => j),
      [0],
    );
    const gap = computeLineLabels([[null, 30]], ["A"], 200);
    assert.deepEqual(
      gap.starts.map(({ i, y }) => [i, y]),
      [[1, 60]],
    );
  });
});

describe("buildSankeyLayout", () => {
  // two sources of 10 and 20 into M, which sends 30 to Z
  const nodes = [
    { id: "a", col: 0 },
    { id: "b", col: 0 },
    { id: "m", col: 1 },
    { id: "z", col: 2 },
  ];
  const links = [
    { from: "a", to: "m", n: 10 },
    { from: "b", to: "m", n: 20 },
    { from: "m", to: "z", n: 30 },
  ];
  const { nodes: out, bands, H } = buildSankeyLayout(nodes, links);
  const { W, LW, RW, NW, GAP, PLOT, TOP } = SANKEY;
  // the tightest column is the first: (480 - 40) / 30 px per unit
  const k = (PLOT - GAP) / 30;
  it("sizes each node by its amount, on one scale", () =>
    assert.deepEqual(
      out.map((x) => +x.h.toFixed(6)),
      [10 * k, 20 * k, 30 * k, 30 * k].map((h) => +h.toFixed(6)),
    ));
  it("places columns evenly between the label margins", () =>
    assert.deepEqual(
      out.map((x) => x.x),
      [LW, LW, LW + (W - LW - RW - NW) / 2, W - RW - NW],
    ));
  it("starts a node level with its first incoming band, and stacks a column GAP apart", () => {
    assert.equal(out[0].y, TOP);
    assert.equal(out[1].y, TOP + 10 * k + GAP);
    assert.equal(out[2].y, TOP); // M's first band leaves A at A's top
    assert.equal(H, Math.max(...out.map((x) => x.y + x.h)) + TOP + 16);
  });
  it("puts the first column's labels left, a node money passes through above, the rest right", () =>
    assert.deepEqual(
      out.map((x) => x.side),
      ["left", "left", "mid", "right"],
    ));
  it("draws each band from the right edge of its source to its target, as wide as its amount", () =>
    assert.deepEqual(
      bands.map((b) => [b.from, b.x1, b.x2, +b.w.toFixed(6)]),
      [
        ["a", LW + NW, out[2].x, +(10 * k).toFixed(6)],
        ["b", LW + NW, out[2].x, +(20 * k).toFixed(6)],
        ["m", out[2].x + NW, out[3].x, +(30 * k).toFixed(6)],
      ],
    ));
});
