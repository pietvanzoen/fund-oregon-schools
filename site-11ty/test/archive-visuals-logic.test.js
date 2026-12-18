// The visual renderers' branches (pie, steps, flow, conditions, line labels, row helpers, citation tags), on tiny fixtures with hand-worked figures.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderConditions } from "../src/_includes/archive/visuals/conditions.js";
import { buildFlowSteps, renderFlow } from "../src/_includes/archive/visuals/flow.js";
import { findVisualTags, renderVisual } from "../src/_includes/archive/visuals/index.js";
import { renderPie } from "../src/_includes/archive/visuals/pie.js";
import {
  formatFigure,
  formatRefs,
  formatStepRefs,
  getRow,
  renderVisualText,
  renderVizLinks,
} from "../src/_includes/archive/visuals/rows.js";
import { renderSteps } from "../src/_includes/archive/visuals/steps.js";

// rows are keyed "data/t/<id>"; each cites "[SRC:t.pdf p.<id>]"
const rows = (spec, unit = "$M") =>
  Object.fromEntries(
    Object.entries(spec).map(([id, value]) => [
      `data/t/${id}`,
      { id, value, unit, source: `[SRC:t.pdf p.${id}]`, alt: "5" },
    ]),
  );
const ctxOf = (dataRows, extra = {}) => ({
  dataRows,
  derived: {},
  entities: {},
  FILE_ENTITY: {},
  visuals: {},
  ...extra,
});

describe("pie", () => {
  // inside: State 25 (slices 10, 15) and Local 75 (slices 20, 55); every slice and group is a row, the total is 100
  const spec = { a: "25", a1: "10", a2: "15", b: "75", b1: "20", b2: "55", tot: "100", s0: "0", s15: "15" };
  const pie = (over = {}) => ({
    id: "p",
    kind: "pie",
    title: "Pie",
    column: "value",
    unit: "$M",
    groups: [
      {
        label: "State",
        ref: "data/t/a",
        slices: [
          { label: "Income tax", ref: "data/t/a1", share: "data/t/s0" },
          { label: "Other", ref: "data/t/a2", share: "data/t/s15" },
        ],
      },
      {
        label: "Local",
        ref: "data/t/b",
        slices: [
          { label: "Property", ref: "data/t/b1" },
          { label: "Rest", ref: "data/t/b2" },
        ],
      },
    ],
    total: "data/t/tot",
    ...over,
  });
  const html = (v = pie(), s = spec) => renderPie(ctxOf(rows(s)), v, true);
  const gradients = (h) =>
    [...h.matchAll(/class="viz-pie-(?:disc|in)" [^>]*?style="background:([^"]+)"/g)].map((m) => m[1]);

  it("scales the outer ring to degrees by the slices' own sum, with a 0.4 degree gap at each edge", () => {
    // 10/100 of 360 is 36 degrees, 15 more is 90, 20 more is 162, the last runs to 360
    const [outer] = gradients(html());
    assert.ok(
      outer.startsWith(
        "conic-gradient(var(--white) 0.00deg 0.40deg, var(--deep) 0 35.60deg, var(--white) 0 36.00deg, ",
      ),
    );
    assert.ok(outer.includes("var(--white) 36.00deg 36.40deg, var(--blue) 0 89.60deg, var(--white) 0 90.00deg"));
    assert.ok(outer.includes("var(--white) 90.00deg 90.40deg, var(--muted) 0 161.60deg, var(--white) 0 162.00deg"));
    assert.ok(
      outer.endsWith("var(--white) 162.00deg 162.40deg, var(--pie-slate-2) 0 359.60deg, var(--white) 0 360.00deg)"),
    );
  });
  it("scales each ring to its own sum, so a group off its slices by rounding still closes the circle", () => {
    // Local 74 against slices of 75 is within rounding (3 values x half a unit = 1.5). State 25 and Local 74 sum to 99:
    // State ends at 25/99 of 360 = 90.9091 degrees
    const h = html(pie(), { ...spec, b: "74" });
    const inner = gradients(h)[1];
    assert.ok(
      inner.startsWith(
        "conic-gradient(var(--white) 0.00deg 0.40deg, var(--pie-blue-in) 0 90.51deg, var(--white) 0 90.91deg",
      ),
    );
    assert.ok(inner.endsWith("var(--white) 0 360.00deg)"));
  });
  it("fails on a group its slices miss by more than rounding", () =>
    assert.throws(() => html(pie(), { ...spec, b: "70" }), /group data\/t\/b: its slices add up to 75, not 70/));
  it("shrinks the gap to a quarter of a slice too thin for 0.4 degrees", () => {
    // 2 of 1000 is 0.72 degrees, so the gap is 0.72 / 4 = 0.18
    const v = pie({
      groups: [
        {
          label: "All",
          ref: "data/t/all",
          slices: [
            { label: "Thin", ref: "data/t/thin" },
            { label: "Wide", ref: "data/t/wide" },
          ],
        },
      ],
      total: undefined,
    });
    const [outer] = gradients(html(v, { all: "1000", thin: "2", wide: "998" }));
    assert.ok(
      outer.startsWith("conic-gradient(var(--white) 0.00deg 0.18deg, var(--deep) 0 0.54deg, var(--white) 0 0.72deg"),
    );
  });
  it("places each group's name at the middle of its arc, 15% of the disc from the centre", () => {
    // State spans 0 to 90 degrees (middle 45): 50 + 15 sin 45 = 60.6, 50 - 15 cos 45 = 39.4; Local spans 90 to 360 (middle 225)
    const h = html();
    assert.ok(h.includes('style="left:60.6%;top:39.4%">State</span>'));
    assert.ok(h.includes('style="left:39.4%;top:60.6%">Local</span>'));
  });
  it("shows a share of 0 as <0.1% and any other share as is", () => {
    const h = html();
    assert.ok(h.includes("<td>10</td><td>&lt;0.1%</td></tr>"));
    assert.ok(h.includes("<td>15</td><td>15%</td></tr>"));
  });
  it("adds the Share column and its note only when some row has a share", () => {
    const withShare = html();
    assert.ok(withShare.includes('<th scope="col">$ $M</th><th scope="col">Share</th>'));
    assert.ok(withShare.includes("Shares of the total are our calculation."));
    const none = pie();
    for (const s of none.groups[0].slices) delete s.share;
    const h = html(none);
    assert.ok(!h.includes("Share"));
    assert.ok(h.includes("<td>10</td></tr>"));
  });
  it("adds the Total row only when the visual has a total", () => {
    assert.ok(
      html().includes(
        '<tfoot><tr class="viz-pie-total"><th scope="row"><span class="viz-pie-name"><span>Total</span></span></th><td>100</td><td></td></tr></tfoot>',
      ),
    );
    assert.ok(!html(pie({ total: undefined })).includes("viz-pie-total"));
  });
  it("gives each slice a swatch of its colour and its group a swatch of the ring's", () => {
    const h = html();
    assert.ok(
      h.includes(
        '<tr class="viz-pie-group"><th scope="row"><span class="viz-pie-name"><span class="viz-swatch" style="background:var(--pie-blue-in)"',
      ),
    );
    assert.ok(
      h.includes(
        '<span class="viz-swatch" style="background:var(--pie-slate-2)" aria-hidden="true"></span><span>Rest</span>',
      ),
    );
  });
  it("puts the subtitle first and links in notes, collapsed when embedded", () => {
    const ctx = ctxOf(rows(spec), {
      FILE_ENTITY: { "topics/t.md": "topic:t" },
      entities: { "topic:t": { url: "/topics/t/" } },
    });
    const v = pie({ subtitle: "For 2026", notes: ["See [the topic](topics/t.md#x) for {data/t/a}."] });
    assert.ok(renderPie(ctx, v, true).startsWith('<p class="viz-sub">For 2026</p>'));
    assert.ok(
      renderPie(ctx, v, true).includes(
        '<h3 class="viz-notes-title">Notes</h3><ul class="viz-notes"><li>See <a href="/topics/t/#x">the topic</a> for $25 million.</li></ul>',
      ),
    );
    assert.ok(
      renderPie(ctx, v, false).includes('<details class="viz-fns"><summary>Notes</summary><ul class="viz-notes">'),
    );
  });
});

describe("steps", () => {
  const step = (over) => ({ title: "One", example: "Ex", rows: [{ label: "Row", cells: ["x"] }], ...over });
  const run = (steps, here = false, extra = {}, dataRows = rows({ s1: "12000000", s2: "36000000" }, "$")) =>
    renderSteps(ctxOf(dataRows), { id: "s", kind: "steps", title: "Steps", steps, ...extra }, here);

  it("keeps an operator on the line of the box after it, and marks the last box as the result", () => {
    const h = run([step({ equation: ["A", "+", "B", "=", "C"] })]);
    assert.ok(
      h.includes(
        '<p class="steps-eq"><span class="steps-box">A</span> <span class="steps-pair"><span class="steps-op">+</span> <span class="steps-box">B</span></span> <span class="steps-pair"><span class="steps-op">=</span> <span class="steps-box out">C</span></span></p>',
      ),
    );
  });
  it("marks a lone box as the result too", () =>
    assert.ok(
      run([step({ equation: ["A"] })]).includes('<p class="steps-eq"><span class="steps-box out">A</span></p>'),
    ));
  it("numbers the steps and puts each title in a heading", () => {
    const h = run([step({ equation: ["A"] }), step({ title: "Two", equation: ["B"] })]);
    assert.ok(h.includes('<span class="steps-n" aria-hidden="true">2</span>Two</h3>'));
  });
  it("fills figures from the rows in the row's own unit", () => {
    const h = run([
      step({ equation: ["{data/t/s1|M2}", "+", "{data/t/s2}"], rows: [{ label: "Sum", cells: ["{data/t/s2|M2}"] }] }),
    ]);
    // 12,000,000 as millions with two decimals, whole dollars with separators, 36 million
    assert.ok(h.includes('<span class="steps-box">$12.00 million</span>'));
    assert.ok(h.includes('<span class="steps-box out">$36,000,000</span>'));
    assert.ok(h.includes("<td>$36.00 million</td>"));
  });
  it("spans a pending row across the remaining columns", () => {
    const h = run([
      step({
        equation: ["A"],
        head: ["Item", "2026", "2027"],
        rows: [
          { label: "Waiting", pending: "Not published" },
          { label: "Done", cells: ["1", "2"], style: "total" },
        ],
      }),
    ]);
    assert.ok(h.includes('<td class="steps-na" colspan="2">Not published</td>'));
    assert.ok(h.includes('<tr class="steps-total"><th scope="row">Done</th><td>1</td><td>2</td></tr>'));
  });
  it("hides the default header and spans one column when a step has no head of its own", () => {
    const h = run([step({ equation: ["A"], rows: [{ label: "Waiting", pending: "Soon" }] })]);
    assert.ok(
      h.includes(
        '<table class="steps-table"><thead class="vh"><tr><th scope="col">Step</th><th scope="col">Amount</th>',
      ),
    );
    assert.ok(h.includes('<td class="steps-na" colspan="1">Soon</td>'));
  });
  it("shows a head's first column to screen readers only", () => {
    const h = run([step({ equation: ["A"], head: ["Item", "2026"] })]);
    assert.ok(
      h.includes(
        '<table class="steps-table steps-cols"><thead><tr><th scope="col"><span class="vh">Item</span></th><th scope="col">2026</th>',
      ),
    );
  });
  it("lists each citation once, the step's own first, and only on the visual's own page", () => {
    const st = step({
      cite: "[SRC:a.pdf p.9]",
      equation: ["{data/t/s1|M2}", "+", "{data/t/s2|M2}", "=", "{data/t/s1|M2}"],
      rows: [{ label: "{data/t/s1:value|#}", cells: ["{data/t/s2}"] }],
    });
    assert.ok(
      run([st], true).includes('<p class="steps-src">Sources: [SRC:a.pdf p.9] [SRC:t.pdf p.s1] [SRC:t.pdf p.s2]</p>'),
    );
    assert.ok(!run([st], false).includes("steps-src"));
  });
  it("draws a split bar sized by each part's value, with the label and figures in its aria-label", () => {
    const h = run([
      step({
        equation: ["A"],
        bar: {
          label: "Split of {data/t/s2|M2}",
          parts: [
            { label: "State", ref: "data/t/s1" },
            { label: "Local", ref: "data/t/s2" },
          ],
        },
      }),
    ]);
    assert.ok(h.includes('aria-label="Split of $36.00 million: State $12.00 million, Local $36.00 million"'));
    assert.ok(h.includes('<span class="steps-seg steps-seg--0" style="flex:12000000">State $12.00M</span>'));
    assert.ok(h.includes('<span class="steps-seg steps-seg--1" style="flex:36000000">Local $36.00M</span>'));
  });
  it("adds a collapsed reference table when the visual has one, with its own sources on the page", () => {
    const table = {
      summary: "Every district",
      cite: "[SRC:z.pdf p.1]",
      head: ["District", "Grant"],
      rows: [{ label: "A", cells: ["{data/t/s1|M2}"] }],
    };
    const h = run([step({ equation: ["A"], cite: "[SRC:z.pdf p.0]" })], true, { table });
    assert.ok(
      h.includes(
        '<details class="viz-fns steps-more"><summary>Every district</summary><table class="steps-table steps-cols">',
      ),
    );
    assert.ok(h.includes("<td>$12.00 million</td>"));
    assert.ok(h.includes("Sources: [SRC:z.pdf p.1] [SRC:t.pdf p.s1]</p></details>"));
  });
});

describe("flow", () => {
  const flow = {
    id: "f",
    kind: "flow",
    title: "Flow",
    columns: 2,
    rows: [
      {
        groups: [
          { name: "Gov", span: 1, boxes: [{ id: "a", label: "Propose", cite: "[SRC:t.pdf p.1]" }] },
          { name: "Leg", span: 1, boxes: [{ id: "b", label: "Adopt", open: "date unknown" }] },
        ],
      },
      { groups: [{ name: "Sch", span: 2, boxes: [{ id: "c", label: "Spend" }] }] },
    ],
    arrows: [
      { from: "a", to: "b", label: "sends", cite: "[SRC:t.pdf p.2]" },
      { from: "b", to: "c", label: "funds", open: "amount" },
    ],
  };
  // column width (760 - 2*2 margin - 16 gutter) / 2 = 370; a 200-wide box centres in its 370 container at +85
  it("lays out groups on the column grid and sizes the drawing to its rows", () => {
    const svg = renderFlow(flow);
    // band 1 is 32 (title) + 33 (one line of text: 14 + 19) + 12 (padding) = 77 tall; the gap between bands is 52
    assert.ok(svg.includes('viewBox="0 0 760 210"'));
    assert.ok(svg.includes('<rect class="fs-group" x="2" y="2" width="370" height="77" rx="12"/>'));
    assert.ok(svg.includes('<rect class="fs-group" x="388" y="2" width="370" height="77" rx="12"/>'));
    assert.ok(svg.includes('<rect class="fs-group" x="2" y="131" width="756" height="77" rx="12"/>'));
  });
  it("centres each box in its group and marks an unconfirmed one open", () => {
    const svg = renderFlow(flow);
    assert.ok(svg.includes('<rect class="fs-box" x="87" y="34" width="200" height="33" rx="8"/>'));
    assert.ok(svg.includes('<rect class="fs-box open" x="473" y="34" width="200" height="33" rx="8"/>'));
    assert.ok(svg.includes('<rect class="fs-box" x="280" y="163" width="200" height="33" rx="8"/>'));
    // the label's baseline: y + (box height - one line) / 2 + font size = 34 + 7 + 15
    assert.ok(svg.includes('<text class="fs-label" x="187" y="56"><tspan x="187">Propose</tspan></text>'));
  });
  it("wraps a long label at the box width, 8.4px a character", () => {
    // 184px of text room fits 21 characters, so "Fund the state school budget" breaks before "budget"
    const one = {
      id: "g",
      title: "G",
      columns: 1,
      rows: [{ groups: [{ name: "N", span: 1, boxes: [{ id: "x", label: "Fund the state school budget" }] }] }],
      arrows: [],
    };
    const svg = renderFlow(one);
    assert.ok(svg.includes('<tspan x="380">Fund the state school</tspan><tspan x="380" dy="19">budget</tspan>'));
    // two lines make the box 14 + 38 = 52 tall
    assert.ok(svg.includes('<rect class="fs-box" x="280" y="34" width="200" height="52" rx="8"/>'));
  });
  it("runs an arrow between boxes in one row side to side, and across rows from bottom to top", () => {
    const svg = renderFlow(flow);
    // same row: from the right edge of A (87 + 200) to 3px short of B (473), at mid height 34 + 16.5
    assert.ok(svg.includes('<path class="fs-arrow" d="M287 50.5H470" marker-end="url(#f-head)"/>'));
    // across rows, one arrow in and out: from the middle of B's bottom edge to the middle of C's top edge
    assert.ok(
      svg.includes(
        '<path class="fs-arrow open" d="M573.0 67C573.0 113.5 380.0 113.5 380.0 160" marker-end="url(#f-head)"/>',
      ),
    );
  });
  it("spreads arrows that share a box along its edge", () => {
    // two arrows leave A for B and C: they start 1/3 and 2/3 along A's bottom edge
    const two = {
      id: "g",
      title: "G",
      columns: 1,
      rows: [
        { groups: [{ name: "Top", span: 1, boxes: [{ id: "a", label: "A" }] }] },
        {
          groups: [
            {
              name: "Low",
              span: 1,
              boxes: [
                { id: "b", label: "B" },
                { id: "c", label: "C" },
              ],
            },
          ],
        },
      ],
      arrows: [
        { from: "a", to: "b", label: "x" },
        { from: "a", to: "c", label: "y" },
      ],
    };
    const starts = [...renderFlow(two).matchAll(/class="fs-arrow" d="M([\d.]+) /g)].map((m) => m[1]);
    // A: colW 756, bw 200, x = 2 + 278 = 280: 280 + 200/3 = 346.7 and 280 + 400/3 = 413.3
    assert.deepEqual(starts, ["346.7", "413.3"]);
  });
  it("lists each step with its source, its open question and where its arrows go", () => {
    const h = buildFlowSteps(flow);
    assert.ok(
      h.includes('<li class="flow-box" id="f-a"><p class="flow-label"><strong>Propose</strong> [SRC:t.pdf p.1]</p>'),
    );
    assert.ok(h.includes('<li><span aria-hidden="true">→ </span><a href="#f-b">Adopt</a>: sends [SRC:t.pdf p.2]</li>'));
    assert.ok(
      h.includes(
        '<li class="flow-box open" id="f-b"><p class="flow-label"><strong>Adopt</strong> </p><p class="flow-open">Not yet confirmed: date unknown</p>',
      ),
    );
    assert.ok(
      h.includes(
        '<li class="open"><span aria-hidden="true">→ </span><a href="#f-c">Spend</a>: funds <em>(amount)</em></li>',
      ),
    );
    // a box with no arrows out has no list of them
    assert.ok(h.includes('<li class="flow-box" id="f-c"><p class="flow-label"><strong>Spend</strong> </p></li>'));
  });
  it("writes the text version from the same file, with open questions", () => {
    const t = renderVisualText(ctxOf({}), flow);
    assert.ok(t.includes("<li><strong>Gov</strong><ul><li>Propose<ul><li>to Adopt: sends</li></ul></li></ul></li>"));
    assert.ok(t.includes("<li>Adopt (not yet confirmed: date unknown)<ul><li>to Spend: funds (amount)</li></ul></li>"));
    assert.ok(!t.includes("<p>Notes:</p>"));
    assert.ok(
      renderVisualText(ctxOf({}), { ...flow, notes: ["A {note}."] }).endsWith(
        "<p>Notes:</p><ul><li>A {note}.</li></ul>",
      ),
    );
  });
});

describe("conditions", () => {
  const dataRows = {
    "data/c/tot": { id: "tot", members: "5", chamber: "Senate", source: "[SRC:c.pdf p.1]" },
    "data/c/need": { id: "need", members: "3", chamber: "Senate", source: "[SRC:c.pdf p.2]" },
  };
  const v = {
    id: "c",
    kind: "conditions",
    title: "Rule",
    groups: [
      { mode: "all", boxes: [{ label: "Pass bill", cite: "[SRC:t.pdf p.1]" }] },
      {
        mode: "any",
        boxes: [{ label: "X" }, { label: "Y", open: "tbd", cite: "[SRC:t.pdf p.9]" }],
      },
    ],
    result: { label: "Law", cite: "[SRC:t.pdf p.3]" },
  };
  const html = (vv = v, here = true) => renderConditions(ctxOf(dataRows), vv, here);

  it("heads each group by its mode and joins groups with and, cards of an any group with or", () => {
    const h = html();
    assert.ok(h.includes('<p class="cond-head">All of these</p>'));
    assert.ok(h.includes('<p class="cond-head">At least one of these</p>'));
    assert.equal(h.split('<p class="cond-join cond-and">and</p>').length, 2);
    assert.equal(h.split('<p class="cond-join">or</p>').length, 2);
  });
  it("marks an unconfirmed card open and says why", () => {
    const h = html();
    assert.ok(
      h.includes(
        '<div class="cond-card open"><p class="cond-label">Y [SRC:t.pdf p.9]</p><p class="flow-open">Not yet confirmed: tbd</p>',
      ),
    );
  });
  it("shows a card's citation only on the visual's own page", () => {
    assert.ok(html(v, true).includes('<p class="cond-label">Pass bill [SRC:t.pdf p.1]</p>'));
    assert.ok(html(v, false).includes('<p class="cond-label">Pass bill</p>'));
  });
  it("ends with an arrow and the result card, with its citation when on its own page", () => {
    assert.ok(html(v, true).includes('<div class="cond-result"><p class="cond-label">Law [SRC:t.pdf p.3]</p></div>'));
    assert.ok(html(v, false).includes('<div class="cond-result"><p class="cond-label">Law</p></div>'));
    assert.ok(!html({ ...v, result: undefined }).includes("cond-result"));
  });
  it("lists a box's items, an unconfirmed one with its reason in place of a citation", () => {
    const withItems = {
      ...v,
      groups: [
        {
          mode: "all",
          boxes: [
            {
              label: "Route",
              items: [
                { label: "Opt 1", cite: "[SRC:t.pdf p.4]" },
                { label: "Opt 2", open: "unclear" },
              ],
            },
          ],
        },
      ],
    };
    assert.ok(
      html(withItems).includes(
        '<p class="cond-one">One of:</p><ul class="cond-items"><li>Opt 1 [SRC:t.pdf p.4]</li><li class="open">Opt 2 <span class="flow-open">Not yet confirmed: unclear</span></li></ul>',
      ),
    );
  });
  it("draws one seat per member of the chamber, the first as many as are needed lit", () => {
    const seats = {
      ...v,
      groups: [{ mode: "all", boxes: [{ label: "Vote", seats: { total: "data/c/tot", needed: "data/c/need" } }] }],
      result: undefined,
    };
    const h = html(seats);
    assert.ok(
      h.includes('<p class="cond-n">3 of 5 members, if every seat is filled [SRC:c.pdf p.1] [SRC:c.pdf p.2]</p>'),
    );
    assert.ok(h.includes('aria-label="3 of 5 Senate members needed, if every seat is filled"'));
    const grid = h.split('<div class="cond-seats"')[1].split("</div>")[0];
    assert.equal(grid.match(/cond-seat on"/g).length, 3);
    assert.equal(grid.match(/class="cond-seat"/g).length, 2);
    assert.ok(h.includes('<ul class="cond-key">'));
    assert.ok(!html({ ...v, result: undefined }).includes("cond-key"));
    assert.ok(!html(seats, false).includes("[SRC:c.pdf"));
  });
});

describe("line end labels", () => {
  // x has two points; the plot is 240px tall, the top gridline 30 (max value 30), so a value v ends at (1 - v/30) * 240px
  const line = (a, b) => ({
    id: "l",
    kind: "line",
    title: "Line",
    column: "value",
    unit: "$M",
    x_label: "Year",
    x: ["2025", "2026"],
    series: [
      { label: a.label, points: ["data/t/30", a.end] },
      { label: b.label, points: ["data/t/30", b.end] },
    ],
  });
  const tops = (v, dataRows) => {
    const h = renderVisual(ctxOf(rows(dataRows), { visuals: { l: v } }), "l", true);
    const ends = h.split('<div class="viz-line-ends"')[1].split("</div>")[0];
    return Object.fromEntries(
      [...ends.matchAll(/style="top:(\d+)px">.*?<b>(.*?)<\/b>/g)].map((m) => [m[2], Number(m[1])]),
    );
  };
  it("leaves labels that don't overlap where their lines end", () => {
    // ends at 30 and 15: 0px and 120px, far apart
    assert.deepEqual(
      tops(line({ label: "Alpha", end: "data/t/30" }, { label: "Beta", end: "data/t/15" }), { 30: "30", 15: "15" }),
      { Alpha: 0, Beta: 120 },
    );
  });
  it("pushes the lower label down by half of each height plus 4px", () => {
    // ends at 30 (0px) and 29 (8px); one-line labels are (1 + 1) * 16 = 32px tall, so they need (32 + 32) / 2 + 4 = 36px
    assert.deepEqual(
      tops(line({ label: "Alpha", end: "data/t/30" }, { label: "Beta", end: "data/t/29" }), { 30: "30", 29: "29" }),
      { Alpha: 0, Beta: 36 },
    );
  });
  it("allows more room for a label that wraps onto more lines", () => {
    // "Quality Education Model" wraps to three lines at about 12 characters: (3 + 1) * 16 = 64px; (64 + 32) / 2 + 4 = 52px
    assert.deepEqual(
      tops(line({ label: "Quality Education Model", end: "data/t/30" }, { label: "Beta", end: "data/t/29" }), {
        30: "30",
        29: "29",
      }),
      {
        "Quality Education Model": 0,
        Beta: 52,
      },
    );
  });
  it("pulls labels up from the bottom edge when the lowest would run off the plot", () => {
    // ends at 0 (240px) and 0.3 (237.6px): the lower is held at 240, the other moves up by 36 to 204
    assert.deepEqual(
      tops(line({ label: "Alpha", end: "data/t/0" }, { label: "Beta", end: "data/t/p3" }), {
        30: "30",
        0: "0",
        p3: "0.3",
      }),
      { Alpha: 240, Beta: 204 },
    );
  });
  it("drops a first-value label that would sit on another line's first point", () => {
    // both lines start at 30 (0px); the second's label moves 17px down, over nothing, but the first's point is 17px above it: left out
    const v = line({ label: "Alpha", end: "data/t/30" }, { label: "Beta", end: "data/t/29" });
    const h = renderVisual(ctxOf(rows({ 30: "30", 29: "29" }), { visuals: { l: v } }), "l", true);
    assert.equal(h.match(/class="viz-line-start"/g).length, 1);
  });
});

describe("rows", () => {
  describe("formatFigure", () => {
    const d = (value, unit) => ({ value, unit });
    it("writes whole dollars with separators and a $", () =>
      assert.equal(formatFigure(d("12345678", "$")), "$12,345,678"));
    it("rounds to the decimals asked for", () => assert.equal(formatFigure(d("1234.56", "$"), "1"), "$1,234.6"));
    it("shows dollars as millions with two decimals by default, or the digits asked for", () => {
      assert.equal(formatFigure(d("12345678", "$"), "M"), "$12.35 million");
      assert.equal(formatFigure(d("12345678", "$"), "M1"), "$12.3 million");
    });
    it("puts a minus sign before the $ of a negative figure", () => {
      assert.equal(formatFigure(d("-41750000", "$"), "M2"), "−$41.75 million");
      assert.equal(formatFigure(d("-5", "$")), "−$5");
    });
    it("reads a $M row as millions already", () => assert.equal(formatFigure(d("10", "$M")), "$10 million"));
    it("adds a percent sign to a percentage and the unit's words to any other unit", () => {
      assert.equal(formatFigure(d("5.5", "%")), "5.5%");
      assert.equal(formatFigure(d("1200", "students")), "1,200 students");
    });
    it("drops the unit when asked with #, and writes a unitless value bare", () => {
      assert.equal(formatFigure(d("1200", "students"), "#"), "1,200");
      assert.equal(formatFigure(d("5.5", "%"), "#"), "5.5");
      assert.equal(formatFigure(d("7", undefined)), "7");
    });
    it("throws on a spec it doesn't know", () =>
      assert.throws(() => formatFigure(d("1", "$"), "x"), /bad display spec \|x/));
  });

  describe("formatRefs and formatStepRefs", () => {
    const v = { id: "v", column: "value" };
    const ctx = ctxOf(rows({ 1: "10", 2: "20" }), {
      derived: { "d/x": { value: "7.5", unit: "%", kind: "estimate" } },
    });
    it("fills {data/...} with the row's value and unit", () =>
      assert.equal(formatRefs(ctx, v, "Gap is {data/t/1}."), "Gap is $10 million."));
    it("reads another column after a colon", () => assert.equal(formatRefs(ctx, v, "{data/t/2:alt}"), "$5 million"));
    it("fills {derived/...} from the derived rows", () =>
      assert.equal(formatRefs(ctx, v, "Up {derived/d/x}"), "Up 7.5%"));
    it("treats missing text as empty", () => assert.equal(formatRefs(ctx, v, undefined), ""));
    it("throws on a row that isn't there, naming the visual and the row", () =>
      assert.throws(() => formatRefs(ctx, v, "{data/t/9}"), /analysis\/visuals\/v\.json: no row data\/t\/9/));
    it("fills a step's {ref|spec} in the row's own unit, using the value column unless one is named", () => {
      const sctx = ctxOf({ "data/t/1": { value: "12345678", alt: "5000000", unit: "$" } });
      assert.equal(
        formatStepRefs(sctx, v, "{data/t/1|M2} and {data/t/1:alt|M1} and {data/t/1}"),
        "$12.35 million and $5.0 million and $12,345,678",
      );
    });
    it("leaves text with no reference alone", () =>
      assert.equal(formatStepRefs(ctx, v, "plain {text}"), "plain {text}"));
  });

  describe("getRow", () => {
    it("takes the unit from the row, else from the visual", () => {
      const ctx = ctxOf({
        "data/t/a": { v: "1", unit: "$M", source: "[SRC:s p.1]" },
        "data/t/b": { v: "2", source: "[SRC:s p.2]" },
      });
      assert.equal(getRow(ctx, { id: "x", unit: "$B" }, "data/t/a", "v").unit, "$M");
      assert.equal(getRow(ctx, { id: "x", unit: "$B" }, "data/t/b", "v").unit, "$B");
    });
    it("cites a derived row with a DER tag and carries its kind", () => {
      const ctx = ctxOf({}, { derived: { "d/x": { value: "3", unit: "$M", kind: "sum" } } });
      assert.deepEqual(getRow(ctx, { id: "x" }, "derived/d/x"), {
        value: "3",
        unit: "$M",
        kind: "sum",
        cite: "[DER:d/x]",
      });
    });
  });

  describe("renderVizLinks", () => {
    const ctx = ctxOf(
      {},
      { FILE_ENTITY: { "topics/a.md": "topic:a" }, entities: { "topic:a": { url: "/topics/a/" } } },
    );
    it("turns a link to a topic file into a link to its page, keeping the anchor", () => {
      assert.equal(
        renderVizLinks(ctx, "See [the topic](topics/a.md#sec-1)."),
        'See <a href="/topics/a/#sec-1">the topic</a>.',
      );
      assert.equal(renderVizLinks(ctx, "[it](topics/a.md)"), '<a href="/topics/a/">it</a>');
    });
    it("leaves other links alone", () =>
      assert.equal(renderVizLinks(ctx, "[x](https://example.org/a.html)"), "[x](https://example.org/a.html)"));
    it("throws on a file with no page", () =>
      assert.throws(() => renderVizLinks(ctx, "[x](topics/zz.md)"), /links to topics\/zz\.md, which has no page/));
  });
});

describe("findVisualTags", () => {
  const tags = (v, dataRows = rows({ 1: "1", 2: "2", 3: "3" })) => findVisualTags(ctxOf(dataRows), v);
  it("lists a bars visual's row citations, then its notes' tags, each once", () => {
    const v = {
      id: "b",
      kind: "bars",
      column: "value",
      bars: [
        { label: "A", ref: "data/t/1", note: "see [VID:v1]" },
        { label: "B", ref: "data/t/2" },
        { label: "C", ref: "data/t/1" },
      ],
      notes: ["Again [SRC:t.pdf p.1] and [NEWS:n1]."],
    };
    assert.deepEqual(tags(v), ["[SRC:t.pdf p.1]", "[SRC:t.pdf p.2]", "[VID:v1]", "[NEWS:n1]"]);
  });
  it("counts a stacked bar's parts but not the unseen sum", () => {
    const v = {
      id: "b",
      kind: "bars",
      column: "value",
      bars: [
        {
          label: "S",
          parts: [
            { label: "x", ref: "data/t/3" },
            { label: "y", ref: "data/t/2" },
          ],
        },
      ],
    };
    assert.deepEqual(tags(v), ["[SRC:t.pdf p.3]", "[SRC:t.pdf p.2]"]);
  });
  it("lists a pie's total first, then each group, slice and share, then its notes", () => {
    const dr = rows({ tot: "3", a: "2", a1: "1", a2: "1", s: "50" });
    const v = {
      id: "p",
      kind: "pie",
      column: "value",
      total: "data/t/tot",
      groups: [{ ref: "data/t/a", slices: [{ ref: "data/t/a1", share: "data/t/s" }, { ref: "data/t/a2" }] }],
      notes: ["n [NEWS:n9]"],
    };
    assert.deepEqual(tags(v, dr), [
      "[SRC:t.pdf p.tot]",
      "[SRC:t.pdf p.a]",
      "[SRC:t.pdf p.a1]",
      "[SRC:t.pdf p.s]",
      "[SRC:t.pdf p.a2]",
      "[NEWS:n9]",
    ]);
  });
  it("skips a line's gap points and adds its gap notes", () => {
    const v = {
      id: "l",
      kind: "line",
      column: "value",
      series: [{ label: "L", points: ["data/t/1", null, "data/t/3"], gap: "No figure [NEWS:g1]" }],
    };
    assert.deepEqual(tags(v), ["[SRC:t.pdf p.1]", "[SRC:t.pdf p.3]", "[NEWS:g1]"]);
  });
  it("lists a flow's box and arrow citations", () => {
    const v = {
      id: "f",
      kind: "flow",
      rows: [
        {
          groups: [
            {
              name: "G",
              span: 1,
              boxes: [
                { id: "a", label: "A", cite: "[SRC:b.pdf p.1]" },
                { id: "b", label: "B" },
              ],
            },
          ],
        },
      ],
      arrows: [{ from: "a", to: "b", label: "x", cite: "[SRC:b.pdf p.2]" }],
    };
    assert.deepEqual(tags(v), ["[SRC:b.pdf p.1]", "[SRC:b.pdf p.2]"]);
  });
  it("lists a conditions visual's seat rows, boxes, items, notes and result", () => {
    const dr = {
      "data/c/tot": { members: "5", chamber: "S", source: "[SRC:c.pdf p.1]" },
      "data/c/need": { members: "3", chamber: "S", source: "[SRC:c.pdf p.2]" },
    };
    const v = {
      id: "c",
      kind: "conditions",
      groups: [
        {
          mode: "all",
          boxes: [
            {
              label: "A",
              cite: "[SRC:x.pdf p.1]",
              seats: { total: "data/c/tot", needed: "data/c/need" },
              items: [{ label: "i", cite: "[SRC:x.pdf p.2]" }],
              note: { label: "n", cite: "[SRC:x.pdf p.3]" },
            },
          ],
        },
      ],
      result: { label: "R", cite: "[SRC:x.pdf p.4]" },
    };
    assert.deepEqual(tags(v, dr), [
      "[SRC:x.pdf p.1]",
      "[SRC:c.pdf p.1]",
      "[SRC:c.pdf p.2]",
      "[SRC:x.pdf p.2]",
      "[SRC:x.pdf p.3]",
      "[SRC:x.pdf p.4]",
    ]);
  });
  it("lists a steps visual's own and referenced citations, and a calendar's event sources", () => {
    const steps = {
      id: "s",
      kind: "steps",
      steps: [
        {
          title: "T",
          example: "E",
          cite: "[SRC:s.pdf p.1]",
          equation: ["{data/t/2}"],
          rows: [{ label: "R", cells: ["{data/t/3}"] }],
          notes: ["n [NEWS:z]"],
        },
      ],
    };
    assert.deepEqual(tags(steps), ["[SRC:s.pdf p.1]", "[NEWS:z]", "[SRC:t.pdf p.2]", "[SRC:t.pdf p.3]"]);
    const cal = { id: "k", kind: "calendar", lanes: [{ label: "L", events: ["data/t/1", "data/t/missing"] }] };
    assert.deepEqual(tags(cal), ["[SRC:t.pdf p.1]"]);
  });
  it("names the row a visual points to when it is missing", () =>
    assert.throws(
      () => tags({ id: "b", kind: "bars", column: "value", bars: [{ label: "A", ref: "data/t/9" }] }),
      /no row data\/t\/9/,
    ));
});

describe("renderVisual", () => {
  const bars = {
    id: "b",
    kind: "bars",
    title: "Bars <1>",
    column: "value",
    unit: "$M",
    bars: [{ label: "A", ref: "data/t/1" }],
  };
  const flow = {
    id: "f",
    kind: "flow",
    title: "Flow",
    columns: 1,
    rows: [{ groups: [{ name: "G", span: 1, boxes: [{ id: "a", label: "A" }] }] }],
    arrows: [],
  };
  const html = (v, here) => renderVisual(ctxOf(rows({ 1: "10" }), { visuals: { [v.id]: v } }), v.id, here);

  it("captions an embedded chart, escaped, and links to its page without the citations", () => {
    const h = html(bars, false);
    assert.ok(h.includes('<figcaption class="chart-title">Bars &#60;1&#62;</figcaption>'));
    assert.ok(h.includes('<p class="chart-src"><a href="/visuals/b/">Sources for this chart</a></p>'));
    assert.ok(!h.includes("[SRC:"));
    assert.ok(!h.includes("aria-label="));
  });
  it("labels a chart on its own page instead, and no link to itself", () => {
    const h = html(bars, true);
    assert.ok(h.includes('aria-label="Bars &#60;1&#62;"'));
    assert.ok(!h.includes("figcaption"));
    assert.ok(!h.includes("chart-src"));
  });
  it("calls a flow a diagram and adds its text version only when embedded", () => {
    assert.ok(html(flow, false).includes("Sources for this diagram</a>"));
    assert.ok(html(flow, false).includes('<details class="viz-text"><summary>Text version</summary>'));
    assert.ok(!html(flow, true).includes("viz-text"));
  });
  it("adds 'and notes' to a flow's link, and lists the notes on its own page", () => {
    const withNotes = { ...flow, notes: ["A <note>"] };
    assert.ok(html(withNotes, false).includes("Sources and notes for this diagram</a>"));
    assert.ok(
      html(withNotes, true).includes(
        '<h3 class="viz-notes-title">Notes</h3><ul class="viz-notes"><li>A &#60;note&#62;</li></ul>',
      ),
    );
  });
  it("throws on an id with no visual and a kind it can't draw", () => {
    assert.throws(() => html(bars, false) && renderVisual(ctxOf({}), "nope", false), /no visual nope/);
    assert.throws(() => html({ ...bars, id: "z", kind: "radar" }, false), /unknown kind radar/);
  });
});
