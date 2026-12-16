// The visual renderers (src/_includes/archive/visuals/), on three-row fixtures with hand-worked figures.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { visualHtml } from "../src/_includes/archive/visuals/index.js";
import { notesBlock, visualText } from "../src/_includes/archive/visuals/rows.js";

const row = (id, value) => ({ id, value, unit: "$M", source: `[SRC:t.pdf p.${id}]` });
const fixture = (...vs) => ({
  dataRows: { "data/t/1": row("1", "10"), "data/t/2": row("2", "20"), "data/t/3": row("3", "30") },
  derived: {},
  entities: {},
  FILE_ENTITY: {},
  visuals: Object.fromEntries(vs.map((v) => [v.id, v])),
});
const bars = (...b) => ({ id: "b", kind: "bars", title: "Bars", column: "value", bars: b });

describe("bars", () => {
  it("lists every bar's value in the text version", () => {
    const v = bars({ label: "A", ref: "data/t/1" }, { label: "B", ref: "data/t/2" }, { label: "C", ref: "data/t/3" });
    const list = visualHtml(fixture(v), "b", true).split('<ul class="viz-fn">')[1];
    for (const t of ["A: $10 million.", "B: $20 million.", "C: $30 million."]) assert.ok(list.includes(t), t);
  });
  it("sizes a stacked bar from the sum of its parts", () => {
    const v = bars(
      {
        label: "S",
        parts: [
          { label: "x", ref: "data/t/1" },
          { label: "y", ref: "data/t/2" },
        ],
      },
      { label: "B", ref: "data/t/2" },
    );
    // the stack is 10 + 20 = 30, the longest bar, so the scale tops out at 30 and B is 20/30 of it
    const sizes = [...visualHtml(fixture(v), "b", true).matchAll(/--size:([\d.]+)/g)].map((m) => m[1]);
    assert.deepEqual(sizes, ["1.0000", "0.6667"]);
  });
  it("throws on a row that isn't there", () =>
    assert.throws(() => visualHtml(fixture(bars({ label: "A", ref: "data/t/9" })), "b", true), /no row data\/t\/9/));
});

it("breaks a line at a null point", () => {
  const v = {
    id: "l",
    kind: "line",
    title: "Line",
    column: "value",
    x: ["2024", "2025", "2026"],
    series: [{ label: "L", points: ["data/t/1", null, "data/t/3"] }],
  };
  // gridlines every 10 up to 30: 10 sits 2/3 down the plot, 30 at the top; x runs 0 to 1000
  assert.match(visualHtml(fixture(v), "l", true), /<path class="viz-line-s1" d="M0\.0 666\.7M1000\.0 0\.0"\/>/);
});

it("says whether a conditions group needs all or any of its boxes", () => {
  const v = {
    id: "c",
    kind: "conditions",
    title: "Rule",
    groups: [
      { mode: "all", boxes: [{ label: "A" }] },
      { mode: "any", boxes: [{ label: "B" }, { label: "C" }] },
    ],
    result: { label: "R" },
  };
  assert.equal(
    visualText(fixture(v), v),
    "<ul><li>All of these:<ul><li>A</li></ul></li><li>At least one of these:<ul><li>B</li><li>C</li></ul></li><li>Result: R</li></ul>",
  );
});

describe("notesBlock", () => {
  it("is a heading on the visual's own page", () => {
    assert.equal(notesBlock(true, "Notes", "<ul></ul>"), '<h3 class="viz-notes-title">Notes</h3><ul></ul>');
  });
  it("is a disclosure when embedded", () => {
    assert.equal(
      notesBlock(false, "Text version", "<p>x</p>"),
      '<details class="viz-fns"><summary>Text version</summary><p>x</p></details>',
    );
  });
});
