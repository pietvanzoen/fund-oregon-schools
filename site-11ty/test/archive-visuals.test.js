// The visual renderers (src/_includes/archive/visuals/), on three-row fixtures with hand-worked figures.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calDate } from "../src/_includes/archive/visuals/calendar.js";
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

it("lists table columns in the text version without drawing them", () => {
  const v = {
    id: "l",
    kind: "line",
    title: "Line",
    column: "value",
    unit: "$M",
    x: ["2024", "2025", "2026"],
    series: [{ label: "L", points: ["data/t/1", "data/t/2", "data/t/2"] }],
    table_columns: [{ label: "T", points: [null, "data/t/3", "data/t/1"], gap: "None in 2024." }],
    table_group: "Parts of L",
  };
  const html = visualHtml(fixture(v), "l", true);
  // one path, scaled to the drawn line's 20 (the table column's 30 doesn't stretch the scale)
  assert.equal(html.match(/<path /g).length, 1);
  assert.match(html, /Gridlines every \$5 million/);
  assert.match(html, /<th scope="col" class="viz-line-gl">L<\/th><th scope="col">T<\/th>/);
  assert.match(html, /<th scope="row">2024<\/th><td class="viz-line-gl">10<\/td><td>no figure<\/td>/);
  assert.match(html, /Figures in \$ million\./); // the one unit covers the table columns too
  assert.match(html, /The columns after L are in this table only, not drawn\./);
  assert.match(html, /<li>T: None in 2024\.<\/li>/);
  // a header row groups the table columns under their own label (#301)
  assert.match(html, /<colgroup span="2"><\/colgroup><colgroup span="1"><\/colgroup>/);
  assert.match(html, /<tr><td colspan="2"><\/td><th scope="colgroup">Parts of L<\/th><\/tr>/);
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

describe("calendar", () => {
  const ev = (id, event, start, end, status) => ({ id, event, start, end, status, source: `[SRC:t.pdf p.${id}]` });
  const cal = () => ({
    dataRows: {
      "data/c/a": ev("a", "Session", "2027-01-01", "2027-01-31", "set by law"),
      "data/c/b": ev("b", "Forecast", "2027-01-31", "", "tentative"),
      "data/c/m": ev("m", "Votes", "2027-02", "", "expected"),
    },
    derived: {},
    entities: {},
    FILE_ENTITY: {},
    visuals: {
      k: {
        id: "k",
        kind: "calendar",
        title: "Cal",
        from: "2027-01",
        to: "2027-02",
        lanes: [
          { label: "Legislature", events: ["data/c/a", "data/c/m"] },
          { label: "Forecasts", events: ["data/c/b"] },
        ],
        rule: "data/c/b",
        notes: ["A note [SRC:t.pdf p.n]."],
      },
    },
  });
  it("places events by day from the first of `from` to the end of `to`", () => {
    // Jan 1 to Mar 1 is 59 days: Jan 31 is day 30 (50.85%); the session runs Jan 1 to the end of Jan 31, 31 days
    // (52.54%); a month-only span covers all of February, 28 days (47.46%)
    const html = visualHtml(cal(), "k", true);
    assert.match(html, /cal-bar cal-law" style="left:0\.00%;width:52\.54%/);
    assert.match(html, /cal-pt cal-tentative[^"]*" style="left:50\.85%/);
    assert.match(html, /cal-bar cal-expected" style="left:52\.54%;width:47\.46%/);
    assert.match(html, /cal-rule" style="left:50\.85%/);
  });
  it("writes a month-only span as months", () => {
    assert.equal(calDate({ start: "2027-04", end: "2027-05" }), "April to May 2027");
    assert.equal(calDate({ start: "2026-12", end: "2027-01" }), "December 2026 to January 2027");
    assert.equal(calDate({ start: "2026-12-01", end: "2027-01-05" }), "Dec. 1, 2026 to Jan. 5, 2027");
  });
  it("lists every event by date, saying which are tentative or expected", () => {
    const list = visualHtml(cal(), "k", true).split('<ol class="cal-list')[1].split("</ol>")[0];
    const items = [...list.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((m) =>
      m[1]
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    );
    assert.deepEqual(items, [
      "Jan. 1 to Jan. 31, 2027 Legislature Session [SRC:t.pdf p.a]",
      "Jan. 31, 2027 Forecasts Forecast (tentative date) [SRC:t.pdf p.b]",
      "February 2027 Legislature Votes (expected) [SRC:t.pdf p.m]",
    ]);
  });
});

describe("sankey", () => {
  // two sources of $10M and $20M into M, which sends $30M on to Z: column totals are 30, 30 and 30
  const v = {
    id: "s",
    kind: "sankey",
    title: "Sankey",
    column: "value",
    unit: "$M",
    nodes: [
      { id: "a", label: "A", col: 0 },
      { id: "b", label: "B", col: 0 },
      { id: "m", label: "M", col: 1 },
      { id: "z", label: "Z", col: 2 },
    ],
    links: [
      { from: "a", to: "m", ref: "data/t/1" },
      { from: "b", to: "m", ref: "data/t/2" },
      { from: "m", to: "z", ref: "data/t/3" },
    ],
  };
  const html = () => visualHtml(fixture(v), "s", true);
  it("draws each link as wide as its amount, to one scale", () => {
    const w = [...html().matchAll(/<path class="sk-link" d="[^"]+" stroke-width="([\d.]+)"/g)].map((m) => Number(m[1]));
    assert.equal(w.length, 3);
    assert.ok(Math.abs(w[1] - 2 * w[0]) < 0.01 && Math.abs(w[2] - 3 * w[0]) < 0.01, String(w));
  });
  it("sizes a node by the larger of what comes in and what goes out", () => {
    const h = [...html().matchAll(/<rect class="sk-node" x="[\d.]+" y="[\d.]+" width="[\d.]+" height="([\d.]+)"/g)].map(
      (m) => Number(m[1]),
    );
    assert.equal(h.length, 4);
    assert.ok(Math.abs(h[2] - (h[0] + h[1])) < 0.01 && Math.abs(h[3] - h[2]) < 0.01, String(h));
  });
  it("labels each node with its amount", () => {
    for (const t of [">A</tspan>", ">$10 million</tspan>", ">M</tspan>", ">$30 million</tspan>"])
      assert.ok(html().includes(t), t);
  });
  it("lists every link in the text version", () => {
    for (const t of [
      '<th scope="row">A</th><td class="sk-to">M</td><td>$10.0 million</td>',
      '<th scope="row">M</th><td class="sk-to">Z</td><td>$30.0 million</td>',
    ])
      assert.ok(html().includes(t), t);
  });
  it("colours each band by its source node's stream and names the streams in a key", () => {
    const streams = [
      { id: "x", label: "Stream X" },
      { id: "y", label: "Stream Y" },
    ];
    const nodes = v.nodes.map((n) => ({ ...n, stream: { a: "x", m: "y" }[n.id] }));
    const out = visualHtml(fixture({ ...v, streams, nodes }), "s", true);
    const cls = [...out.matchAll(/<path class="sk-link([^"]*)"/g)].map((m) => m[1]);
    assert.deepEqual(cls, [" sk-s1", "", " sk-s2"]);
    assert.ok(out.includes('<span class="viz-swatch sk-sw sk-s2" aria-hidden="true"></span>Stream Y'));
  });
});
