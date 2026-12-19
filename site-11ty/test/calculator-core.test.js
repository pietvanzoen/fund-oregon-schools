// The formula calculator's functional core (#358): everything the page does that isn't reading or writing the DOM
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildGroups,
  buildOutsideRow,
  buildScatterPoints,
  buildSwarmLayout,
  computeCapCost,
  computeOnTopAdded,
  computeSummary,
  computeWeightEffects,
  countStudents,
  findNearestDot,
  formatCapValue,
  getDirection,
  getLocaleName,
  getSizeGroup,
  LOCALE_NAMES,
  OUTSIDE_ID,
  readCap,
  readWeights,
} from "../src/assets/calculator-results.js";
import {
  buildWeightChips,
  buildWorkedExample,
  computeAdmwFromCounts,
  countText,
  filterVisibleRows,
  formatCapNote,
  formatExtYearNote,
  formatSignedUsd,
  formatSpokenSummary,
  formatSumNote,
  formatUsd,
  formatWeightNote,
  getLargerYear,
  getNextSort,
  renderExample,
  renderGroups,
  renderRow,
  renderStudents,
  renderSwarm,
  renderTip,
  renderToneAttr,
  renderWeightEffects,
  renderWeightEffectsTable,
  toModeRows,
} from "../src/assets/calculator-view.js";

const LAW = { sped: 1, el: 0.5, poverty: 0.25, foster_nd: 0.25, pregnant_parenting: 1, small: 1 };

describe("readWeights", () => {
  it("takes every number from 0 to 3, and 0.5 to 2 for the small school corrections", () => {
    const r = readWeights({ sped: 0, el: 3, poverty: 0.4, foster_nd: 0, pregnant_parenting: 1.25, small: 2 }, LAW);
    assert.deepEqual(r.weights, { sped: 0, el: 3, poverty: 0.4, foster_nd: 0, pregnant_parenting: 1.25, small: 2 });
    assert.deepEqual(r.invalid, []);
    assert.deepEqual(readWeights({ ...LAW, small: 0.5 }, LAW).invalid, []);
  });
  it("keeps current law's weight for an empty or out-of-range box, and names it", () => {
    const r = readWeights(
      { sped: Number.NaN, el: 3.5, poverty: -0.1, foster_nd: 0.5, pregnant_parenting: 2, small: 2.5 },
      LAW,
    );
    assert.deepEqual(r.weights, { sped: 1, el: 0.5, poverty: 0.25, foster_nd: 0.5, pregnant_parenting: 2, small: 1 });
    assert.deepEqual(r.invalid, ["sped", "el", "poverty", "small"]);
    assert.deepEqual(readWeights({ ...LAW, small: 0.4 }, LAW).invalid, ["small"]);
  });
});

describe("getSizeGroup and getLocaleName", () => {
  it("puts a district in its ADMr band", () => {
    assert.equal(getSizeGroup(249.99), "Under 250");
    assert.equal(getSizeGroup(250), "250 to 999");
    assert.equal(getSizeGroup(999.9), "250 to 999");
    assert.equal(getSizeGroup(1000), "1,000 to 4,999");
    assert.equal(getSizeGroup(19999), "5,000 to 19,999");
    assert.equal(getSizeGroup(20000), "20,000 or more");
  });
  it("lists the locales from rural to city, as the size table goes from small to large", () =>
    assert.deepEqual(LOCALE_NAMES, ["Rural", "Town", "Suburb", "City"]));
  it("names the NCES locale's basic type", () => {
    assert.deepEqual([11, 13, 21, 23, 31, 33, 41, 43].map(getLocaleName), [
      "City",
      "City",
      "Suburb",
      "Suburb",
      "Town",
      "Town",
      "Rural",
      "Rural",
    ]);
  });
});

describe("buildGroups", () => {
  const rows = [
    { change: 100, odeTotal: 1000 },
    { change: -50, odeTotal: 2000 },
    { change: 0.4, odeTotal: 500 },
    { change: -20, odeTotal: 1000 },
    { change: 30, odeTotal: 1500 },
  ];
  const g = buildGroups(rows, ["A", "A", "B", "A", "B"], ["A", "B", "C"]);
  it("keeps the order given and drops a group with no districts", () =>
    assert.deepEqual(
      g.map((x) => x.name),
      ["A", "B"],
    ));
  it("counts, totals and takes the change as a share of the group's formula funding", () => {
    // A: +100, -50, -20 -> 1 gains, 2 lose, none unchanged, total +30 of 4,000 = 0.75%
    assert.deepEqual(g[0], { name: "A", n: 3, up: 1, down: 2, none: 0, total: 30, pct: 0.75 });
    // B: +0.40 shows as $0, so 1 gains and 1 doesn't change; +30.4 of 2,000 = 1.52%
    assert.equal(g[1].up, 1);
    assert.equal(g[1].down, 0);
    assert.equal(g[1].none, 1);
    assert.ok(Math.abs(g[1].total - 30.4) < 1e-9);
    assert.ok(Math.abs(g[1].pct - 1.52) < 1e-9);
  });
  it("renders a row per group, with the sign and colour on each change", () => {
    const html = renderGroups(g);
    assert.equal(html.match(/<tr/g).length, 2);
    assert.ok(
      html.startsWith(
        '<tr><th scope="row">A</th><td>3</td><td>1</td><td>2</td><td>0</td><td class="calc-up">+$30</td><td class="calc-up">+0.75%</td></tr>',
      ),
    );
  });
});

describe("computeSummary", () => {
  const rows = [{ change: 100.4 }, { change: 0.6 }, { change: -0.4 }, { change: -50 }, { change: 0 }];
  const s = computeSummary({ rows, holdHarmless: 50.4, ratio: 2.5 });
  it("sums every increase, even under $1, and takes the reduction from the formula", () => {
    assert.equal(s.gain, 101);
    assert.equal(s.loss, 50.4);
  });
  it("counts changes that show as $1 or more, and the rest as no change", () => {
    // +100.40 and +0.60 (shows +$1) up; -0.40 ($0) and 0 none; -50 down
    assert.equal(s.up, 2);
    assert.equal(s.down, 1);
    assert.equal(s.none, 2);
  });
  it("carries the ratio", () => assert.equal(s.ratio, 2.5));
});

describe("text", () => {
  it("formats dollars without a sign", () => {
    assert.equal(formatUsd(1234567.6), "$1,234,568");
    assert.equal(formatUsd(-5), "$5");
  });
  it("signs changes, with a true minus, and calls anything under 50 cents $0", () => {
    assert.equal(formatSignedUsd(1500), "+$1,500");
    assert.equal(formatSignedUsd(-1500), "−$1,500");
    assert.equal(formatSignedUsd(0.4), "$0");
  });
  it("tints a change that shows as $1 or more: blue up, orange down", () => {
    assert.equal(renderToneAttr(1), ' class="calc-up"');
    assert.equal(renderToneAttr(-1), ' class="calc-down"');
    assert.equal(renderToneAttr(0.4), "");
  });
  it("takes a change's direction from its value rounded to the dollar, as signed shows it", () => {
    // [value, direction, signed]: 50 cents and up rounds to $1 either way
    for (const [v, dir, text] of [
      [0.4, 0, "$0"],
      [0.5, 1, "+$1"],
      [0.99, 1, "+$1"],
      [-0.4, 0, "$0"],
      [-0.5, -1, "−$1"],
      [-0.99, -1, "−$1"],
    ]) {
      assert.equal(getDirection(v), dir, `direction(${v})`);
      assert.equal(formatSignedUsd(v), text, `signed(${v})`);
      assert.equal(renderToneAttr(v), dir > 0 ? ' class="calc-up"' : dir < 0 ? ' class="calc-down"' : "", `tone(${v})`);
    }
  });
  it("counts districts in words that agree", () => {
    assert.equal(countText(0, "more"), "No district gets more");
    assert.equal(countText(1, "less"), "1 district gets less");
    assert.equal(countText(31, "more"), "31 districts get more");
  });
  it("speaks one summary", () => {
    assert.equal(
      formatSpokenSummary({ gain: 1000, loss: 900, up: 2, down: 1, none: 0 }, 400000),
      "Money shifted $1,000, 0.25% of the total. Cost to hold every district harmless $900. 2 districts get more, 1 district gets less.",
    );
  });
});

describe("filterVisibleRows", () => {
  const rows = [
    { name: "Baker SD 5J", county: "Baker", change: 5 },
    { name: "Adel SD 21", county: "Lake", change: -9 },
    { name: "Lake County SD 7", county: "Lake", change: 1 },
  ];
  it("filters on district or county, ignoring case and spaces around the query", () => {
    assert.deepEqual(
      filterVisibleRows(rows, { query: " LAKE ", key: "name", dir: 1 }).map((r) => r.name),
      ["Adel SD 21", "Lake County SD 7"],
    );
  });
  it("keeps the outside row last whatever the sort", () => {
    const all = [...rows, { id: OUTSIDE_ID, name: "Programs outside districts", county: "Statewide", change: -20 }];
    for (const dir of [1, -1])
      assert.equal(filterVisibleRows(all, { query: "", key: "change", dir }).at(-1).id, OUTSIDE_ID);
  });
  it("sorts text A to Z and numbers by value, either way", () => {
    assert.deepEqual(
      filterVisibleRows(rows, { query: "", key: "name", dir: 1 }).map((r) => r.name),
      ["Adel SD 21", "Baker SD 5J", "Lake County SD 7"],
    );
    assert.deepEqual(
      filterVisibleRows(rows, { query: "", key: "change", dir: -1 }).map((r) => r.change),
      [5, 1, -9],
    );
  });
  it("leaves the rows it was given alone", () => {
    filterVisibleRows(rows, { query: "", key: "change", dir: 1 });
    assert.equal(rows[0].name, "Baker SD 5J");
  });
});

describe("getNextSort", () => {
  it("sorts a new text column A to Z and a new number column largest first", () => {
    assert.deepEqual(getNextSort({ key: "name", dir: 1 }, "county"), { key: "county", dir: 1 });
    assert.deepEqual(getNextSort({ key: "name", dir: 1 }, "change"), { key: "change", dir: -1 });
  });
  it("flips the column already sorted", () => {
    assert.deepEqual(getNextSort({ key: "change", dir: -1 }, "change"), { key: "change", dir: 1 });
  });
});

describe("renderRow", () => {
  it("shows the programs outside districts as a plain row with its note, not a link", () => {
    const html = renderRow({
      id: OUTSIDE_ID,
      name: "Programs outside districts",
      county: "Statewide",
      ode: 100,
      grant: 90,
      change: -10,
      perWeighted: -1,
      ext: 10,
    });
    assert.ok(
      html.startsWith('<tr class="calc-outside"><th scope="row">Programs outside districts<span class="calc-hint">'),
    );
    assert.ok(!html.includes("data-ex"));
    assert.ok(html.includes('<td class="calc-down">−$10</td>'));
  });
  const row = { id: "7", name: "A & B SD", county: "Lake", ode: 1000, grant: 1200, change: 200, perWeighted: 2 };
  it("escapes names, links each to its worked example and tints both change cells", () => {
    assert.equal(
      renderRow(row),
      '<tr><th scope="row"><a href="#one-district-step-by-step" data-ex="7">A &#38; B SD</a></th><td>Lake</td><td>$1,000</td><td>$1,200</td><td class="calc-up">+$200</td><td class="calc-up">+$2</td></tr>',
    );
  });
  it("colours the Per ADMw cell by its own value", () =>
    assert.match(
      renderRow({ ...row, change: -200, perWeighted: -0.3 }),
      /<td class="calc-down">−\$200<\/td><td>\$0<\/td><\/tr>$/,
    ));
  it("marks a district the estimate gives $0 with the footnote", () => {
    const html = renderRow({ ...row, ode: 0, grant: 0, change: 0, perWeighted: 0 });
    assert.match(
      html,
      /^<tr><th scope="row"><a href="#one-district-step-by-step" data-ex="7">A &#38; B SD<\/a> <a class="calc-fn" href="#calc-zero" aria-label="Why \$0">\*<\/a><\/th>/,
    );
  });
});

describe("buildWorkedExample", () => {
  const F = {
    ext: 10,
    target: 1000,
    trans: 500,
    local: 4000,
    ssf: 6000,
    gpg: 9500,
    cur: 9,
    prior: 8.5,
    counts: { cur: { sped: 2 }, prior: { sped: 1.5 } },
    pages: { est: 13, cur: 15, prior: 16 },
  };
  const PARTS = { spedCounted: { cur: 2, prior: 1.5 }, added: { cur: 0, prior: 0 }, admwNew: { cur: 9, prior: 8.5 } };
  const LAWROW = { admw: 10, gpg: 9500, grant: 6000, ...PARTS };
  const NEW = {
    spedCounted: { cur: 3, prior: 1.5 },
    added: { cur: 1.5, prior: 0.25 },
    admwNew: { cur: 10.5, prior: 8.75 },
  };
  const row = { admw: 10.5, gpg: 8400, grant: 4900, change: -1100, ...NEW };
  const DOCS = { est: "https://x.test/est.pdf", cur: "https://x.test/cur.pdf", prior: "https://x.test/prior.pdf" };
  const steps = buildWorkedExample(F, row, 0.8, LAWROW, 0.95);
  const by = (list, label) => list.find((x) => x.label === label);
  it("starts from the student counts: special education counted, weighted students added, ADMw, each year", () => {
    assert.deepEqual(
      steps.slice(0, 6).map((x) => [x.label, x.name, x.law, x.value]),
      [
        ["Special education students counted, 2026-27", "sped_counted_cur", "2.00", "3.00"],
        ["Special education students counted, 2025-26", "sped_counted_prior", "1.50", "1.50"],
        ["Weighted students added, 2026-27", "added_cur", "0.0000", "+ 1.5000"],
        ["Weighted students added, 2025-26", "added_prior", "0.0000", "+ 0.2500"],
        ["ADMw, 2026-27", "admw_cur_new", "9.0000", "10.5000"],
        ["ADMw, 2025-26", "admw_prior_new", "8.5000", "8.7500"],
      ],
    );
  });
  it("then walks from extended ADMw to the grant at current law and at your weights, one operation a row", () => {
    assert.deepEqual(
      steps.slice(6).map((x) => [x.law, x.value]),
      [
        ["10.0000", "10.5000"],
        ["× $1,000.00", "× $1,000.00"],
        ["× 0.950000000", "× 0.800000000"],
        ["$9,500", "$8,400"],
        ["+ $500", "+ $500"],
        ["− $4,000", "− $4,000"],
        ["$6,000", "$4,900"],
        ["", "−$1,100"],
      ],
    );
  });
  it("names each step's column in the CSV", () => {
    assert.deepEqual(
      steps.slice(6).map((x) => x.name),
      ["ext_new", "target", "ratio", "gpg", "transportation", "local_before_cap", "grant", "change"],
    );
  });
  it("marks the subtotals, the grant and the change", () => {
    assert.deepEqual(
      steps.filter((x) => x.total).map((x) => x.value),
      ["10.5000", "$8,400", "$4,900", "−$1,100"],
    );
  });
  it("shows the department's printed figure where it prints one, with its page", () => {
    const withDocs = buildWorkedExample(F, row, 0.8, LAWROW, 0.95, DOCS);
    const dept = (label) => by(withDocs, label).dept;
    assert.match(
      dept("Special education students counted, 2026-27"),
      /^2\.00<a [^>]*href="https:\/\/x\.test\/cur\.pdf#page=15"[^>]*>p\.15<\/a>$/,
    );
    assert.match(dept("ADMw, 2025-26"), /^8\.50<a [^>]*href="https:\/\/x\.test\/prior\.pdf#page=16"[^>]*>p\.16<\/a>$/);
    assert.match(dept("Extended ADMw"), /^10\.0000<a [^>]*href="https:\/\/x\.test\/est\.pdf#page=13"/);
    assert.match(dept("General Purpose Grant"), /^\$9,500\.00<a [^>]*#page=13/);
    assert.match(dept("State School Fund grant"), /^\$6,000\.00<a [^>]*#page=13/);
    assert.match(dept("Plus its transportation grant"), /^\+ \$500\.00</);
    assert.match(dept("Less its local revenue"), /^− \$4,000\.00</);
    assert.match(dept("Times the funding ratio"), /^× 0\.950000000</);
  });
  it("leaves the department's column empty for what it doesn't print, and has no link without the documents", () => {
    const withDocs = buildWorkedExample(F, row, 0.8, LAWROW, 0.95, DOCS);
    for (const label of ["Weighted students added, 2026-27", "Weighted students added, 2025-26", "Change"])
      assert.equal(by(withDocs, label).dept, "");
    assert.equal(by(steps, "General Purpose Grant").dept, "$9,500.00");
  });
  it("signs the weighted students added: a lowered weight shows a minus, none shows 0.0000", () => {
    const lowered = buildWorkedExample(
      F,
      { ...row, added: { cur: -40, prior: 20.4 } },
      0.8,
      { ...LAWROW, added: { cur: 0, prior: -0.5 } },
      0.95,
    );
    const added = lowered.filter((x) => /^Weighted students added/.test(x.label));
    assert.deepEqual(
      added.map((x) => [x.law, x.value]),
      [
        ["0.0000", "− 40.0000"],
        ["− 0.5000", "+ 20.4000"],
      ],
    );
  });
  it("says the 2025-26 ADMw can be 0.01 off the printed total, without a count of districts", () => {
    const note = by(steps, "ADMw, 2025-26").note;
    assert.match(note, /can be 0\.01 off the printed total/);
    assert.doesNotMatch(note, /\d+ districts/);
  });
  it("shows the department's printed funding ratio, not the recomputed one", () => {
    const printed = buildWorkedExample(F, row, 0.8, LAWROW, 0.95, DOCS, 0.9512345);
    assert.match(by(printed, "Times the funding ratio").dept, /^× 0\.951234500</);
    assert.equal(by(printed, "Times the funding ratio").law, "× 0.950000000");
  });
  it("labels the department's page link with its visible text first", () => {
    const withDocs = buildWorkedExample(F, row, 0.8, LAWROW, 0.95, DOCS);
    assert.match(by(withDocs, "ADMw, 2025-26").dept, /aria-label="p\.16, 2025-26 ADMw breakout"/);
  });
  it("gives the rows table roles, so a phone layout that drops the table display keeps its meaning", () => {
    const html = renderExample(buildWorkedExample(F, row, 0.8, LAWROW, 0.95, DOCS));
    assert.equal(html.match(/<tr role="row"/g).length, 14);
    assert.ok(html.includes('<th scope="row" role="rowheader">'));
    assert.equal(html.match(/<td role="cell"/g).length, 14 * 3);
  });
  it("says when the grant would be below $0", () => {
    const low = buildWorkedExample(
      { ...F, local: 9000 },
      { ...row, admw: 10, gpg: 8000, grant: 0, change: -6000 },
      0.8,
      LAWROW,
      0.95,
    );
    assert.match(by(low, "State School Fund grant").note, /never less than \$0/);
    assert.equal(by(low, "State School Fund grant").name, "grant_before_floor, then grant");
  });
  it("uses a capped district's local revenue before the department's cap, and says so", () => {
    const zero = buildWorkedExample(
      { ...F, ssf: 0, adj: -500 },
      { ...row, admw: 10, gpg: 8000, grant: 4000, change: 4000 },
      0.8,
      LAWROW,
      0.95,
    );
    const less = zero.find((x) => /^Less its local revenue/.test(x.label));
    assert.equal(less.value, "− $4,500");
    assert.match(less.label, /before the department's cap/);
    assert.match(less.note, /calc-zero/);
  });
  it("has no note on the grant otherwise", () => assert.equal(by(steps, "State School Fund grant").note, undefined));
  it("renders a row per step with all columns, the change tinted, the column name under the label", () => {
    const html = renderExample(buildWorkedExample(F, row, 0.8, LAWROW, 0.95, DOCS));
    assert.equal(html.match(/<tr/g).length, 14);
    assert.ok(
      html.includes(
        '<td role="cell"></td><td role="cell" class="calc-down">−$1,100</td><td role="cell" class="calc-dept"></td>',
      ),
    );
    assert.ok(html.includes('<td role="cell">× 0.950000000</td><td role="cell">× 0.800000000</td>'));
    assert.ok(html.includes('<span class="calc-hint"><code>sped_counted_cur</code></span>'));
    assert.ok(html.includes('<td role="cell" class="calc-dept">$6,000.00<a '));
  });
});

describe("formatWeightNote", () => {
  it("gives the change in weight and the weighted students it adds statewide", () => {
    assert.deepEqual(formatWeightNote(1.45, 1, 66206), {
      text: "+0.45 from current law, adds about 29,793 weighted students to the 2026-27 count",
      tone: "calc-up",
    });
  });
  it("says removes for a lower weight", () => {
    assert.deepEqual(formatWeightNote(0.25, 0.5, 1000), {
      text: "−0.25 from current law, removes about 250 weighted students from the 2026-27 count",
      tone: "calc-down",
    });
  });
  it("says nothing at current law", () => assert.deepEqual(formatWeightNote(1, 1, 66206), { text: "", tone: "" }));
  it("keeps the precision the calculation uses", () => {
    assert.equal(
      formatWeightNote(1.004, 1, 1000).text,
      "+0.004 from current law, adds about 4 weighted students to the 2026-27 count",
    );
  });
});

describe("toModeRows", () => {
  const rows = [{ id: "1", ode: 0, grant: 300, change: 300, perWeighted: 30, ext: 10, odeTotal: 1000, total: 1100 }];
  it("leaves the state grant view alone", () => assert.equal(toModeRows(rows, "grant"), rows));
  it("shows formula revenue, state plus local, in the same columns", () => {
    const [x] = toModeRows(rows, "formula");
    assert.deepEqual([x.ode, x.grant, x.change, x.perWeighted], [1000, 1100, 100, 10]);
    assert.equal(rows[0].ode, 0);
  });
  it("drops the $0 footnote marker there, since the state grant isn't shown", () => {
    assert.ok(!renderRow({ name: "A", county: "", ...toModeRows(rows, "formula")[0] }).includes("calc-fn"));
  });
});

describe("renderStudents", () => {
  const d = {
    admr: { cur: 1000.5, prior: 900 },
    postgrad: { cur: 0, prior: 0 },
    counts: {
      cur: { sped: 10.5, el: 0, poverty: 20, foster_nd: 0, pregnant_parenting: 1, small: 7.25 },
      prior: { sped: 11, el: 2, poverty: 19, foster_nd: 0, pregnant_parenting: 0, small: 7.25 },
    },
  };
  const html = renderStudents(d, {
    sped: 1.5,
    el: 0.5,
    poverty: 0.25,
    foster_nd: 0.25,
    pregnant_parenting: 1,
    small: 2,
  });
  it("lists each weight's students in both years with the weight in use", () => {
    assert.equal(html.match(/<tr/g).length, 8); // ADMr, six groups, total
    assert.ok(html.includes('<th scope="row">Special education</th><td>10.50</td><td>11.00</td><td>1.50</td>'));
  });
  it("starts with the resident students at a fixed weight of 1.00, with thousands separators", () =>
    assert.ok(
      html.startsWith(
        '<tr><th scope="row">Resident students (ADMr)</th><td>1,000.50</td><td>900.00</td><td>1.00</td></tr>',
      ),
    ));
  it("ends with each year's ADMw at the weights in use, marked as a total, with no weight", () => {
    // 2026-27: 1,000.5 + 10.5 x 1.5 + 0 + 20 x 0.25 + 1 x 1 + 7.25 x 2 = 1,036.75; 2025-26: 900 + 11 x 1.5 + 2 x 0.5 + 19 x 0.25 + 0 + 7.25 x 2 = 936.75
    assert.ok(
      html.endsWith(
        '<tr class="calc-total"><th scope="row">ADMw: each count × its weight</th><td>1,036.75</td><td>936.75</td><td></td></tr>',
      ),
    );
  });
  it("shows post-graduate scholars at −0.25 only when a district has any, and takes them off the total", () => {
    assert.ok(!html.includes("Post-graduate"));
    const some = renderStudents({ ...d, postgrad: { cur: 0, prior: 4 } }, LAW);
    assert.ok(
      some.includes('<th scope="row">Post-graduate scholars</th><td>0.00</td><td>4.00</td><td>−0.25</td></tr>'),
    );
    assert.equal(some.match(/<tr/g).length, 9);
    // 2025-26 at current law: 900 + 11 + 1 + 4.75 + 0 + 7.25 − 1 = 923.00
    assert.ok(some.includes("<td>923.00</td><td></td></tr>"));
  });
  it("shows a weight at the precision the calculation uses", () => {
    assert.ok(renderStudents(d, { ...LAW, sped: 1.004 }).includes("<td>1.004</td>"));
  });
  it("adds the small school corrections' ADMw with their scale", () =>
    assert.ok(html.includes("<td>7.25</td><td>7.25</td><td>2.00</td></tr>")));
  it("counts special education students at the cap and shows the child count before it", () => {
    // this year 10.5 counted of 30 children, 10.5 being 11% of ADMr: 20% counts 10.5 x 20 / 11 = 19.09
    const capped = { ...d, iep: { cur: { child: 30, capped: 10.5 }, prior: { child: 11, capped: 11 } } };
    const out = renderStudents(capped, LAW, 0.2);
    assert.equal(out.match(/<tr/g).length, 9); // with ADMr and the total
    assert.ok(out.includes('<th scope="row">Special education</th><td>19.09</td><td>11.00</td><td>1.00</td>'));
    assert.ok(out.includes("<td>30.00</td><td>11.00</td><td></td></tr>"));
    assert.ok(renderStudents(capped, LAW, Infinity).includes("<td>30.00</td><td>11.00</td><td>1.00</td>"));
  });
});

describe("computeAdmwFromCounts", () => {
  const d = {
    admr: { cur: 100, prior: 90 },
    postgrad: { cur: 2, prior: 0 },
    counts: {
      cur: { sped: 10, el: 4, poverty: 8, foster_nd: 0, pregnant_parenting: 1, small: 3 },
      prior: { sped: 9, el: 4, poverty: 8, foster_nd: 0, pregnant_parenting: 0, small: 3 },
    },
  };
  it("adds resident students and each group's students times its weight, less post-graduate scholars at 0.25", () => {
    assert.equal(computeAdmwFromCounts(d, "cur", LAW, 0.11), 100 + 10 + 2 + 2 + 1 + 3 - 0.5);
    assert.equal(computeAdmwFromCounts(d, "prior", { ...LAW, el: 1 }, 0.11), 90 + 9 + 4 + 2 + 0 + 3);
  });
  it("counts special education at the cap, as the step table does", () => {
    const capped = { ...d, iep: { cur: { child: 20, capped: 11 }, prior: { child: 9, capped: 9 } } };
    // 11 counted at 11% of ADMr 100; at 22% it is 22 x ... capped 11 x 0.22 / 0.11 = 22, up to the 20 children
    assert.equal(computeAdmwFromCounts(capped, "cur", LAW, 0.22), 100 + 20 + 2 + 2 + 1 + 3 - 0.5);
  });
});

describe("getLargerYear and formatExtYearNote", () => {
  const by = (cur, prior) => ({ cur, prior });
  it("names the year with the larger ADMw, or equal", () => {
    assert.equal(getLargerYear(by(10, 9)), "cur");
    assert.equal(getLargerYear(by(9, 10)), "prior");
    assert.equal(getLargerYear(by(9, 9)), "equal");
  });
  it("names the year once when current law and your weights pick the same one", () => {
    assert.equal(formatExtYearNote(by(9, 10), by(9.5, 10.5)), "The larger year's ADMw: 2025-26");
    assert.equal(formatExtYearNote(by(10, 9), by(11, 9)), "The larger year's ADMw: 2026-27");
  });
  it("gives both when your weights pick the other year", () => {
    assert.equal(
      formatExtYearNote(by(10, 9), by(10, 12)),
      "The larger year's ADMw: 2026-27 at current law, 2025-26 at your weights",
    );
    assert.equal(
      formatExtYearNote(by(9, 10), by(12, 10)),
      "The larger year's ADMw: 2025-26 at current law, 2026-27 at your weights",
    );
  });
  it("says so when the two years are equal", () => {
    assert.equal(formatExtYearNote(by(9, 9), by(9, 9)), "The two years' ADMw are equal");
    assert.equal(
      formatExtYearNote(by(9, 9), by(9, 10)),
      "The two years' ADMw are equal at current law; the larger at your weights: 2025-26",
    );
    assert.equal(
      formatExtYearNote(by(9, 10), by(9, 9)),
      "The larger year's ADMw at current law: 2025-26; the two years are equal at your weights",
    );
  });
  it("sits on the Extended ADMw row of the steps", () => {
    const F = {
      id: "1",
      ext: 10,
      cur: 9,
      prior: 10,
      target: 1,
      trans: 0,
      local: 0,
      ssf: 0,
      gpg: 0,
      counts: { cur: { sped: 0 }, prior: { sped: 0 } },
    };
    const mk = (cur, prior) => ({
      admw: 10,
      gpg: 0,
      grant: 0,
      change: 0,
      spedCounted: by(0, 0),
      added: by(0, 0),
      admwNew: by(cur, prior),
    });
    const step = buildWorkedExample(F, mk(9, 12), 1, mk(9, 10), 1).find((x) => x.label === "Extended ADMw");
    assert.equal(step.note, "The larger year's ADMw: 2025-26");
    assert.equal(
      buildWorkedExample(F, mk(13, 12), 1, mk(9, 10), 1).find((x) => x.label === "Extended ADMw").note,
      "The larger year's ADMw: 2025-26 at current law, 2026-27 at your weights",
    );
  });
});

describe("readCap", () => {
  it("reads a percent as a share of ADMr", () => assert.equal(readCap("12"), 0.12));
  it("reads no cap as Infinity", () => assert.equal(readCap("none"), Infinity));
  it("writes a cap back as the box's value", () => {
    assert.equal(formatCapValue(0.11), "11");
    assert.equal(formatCapValue(Infinity), "none");
  });
});

describe("countStudents", () => {
  // A: 30 children, 11 counted, 4 learners; B: 5 of 5, 6 learners. At 20%, A counts 20: 25 in special education
  const districts = [
    { counts: { cur: { sped: 11, el: 4 } }, iep: { cur: { child: 30, capped: 11 } } },
    { counts: { cur: { sped: 5, el: 6 } }, iep: { cur: { child: 5, capped: 5 } } },
  ];
  it("adds each group's 2026-27 students statewide", () =>
    assert.deepEqual(countStudents(districts, ["el"]), { el: 10 }));
  it("counts special education students at the cap", () => {
    assert.deepEqual(countStudents(districts, ["sped", "el"], 0.2), { sped: 25, el: 10 });
    assert.equal(countStudents(districts, ["sped"]).sped, 16);
  });
});

describe("formatCapNote", () => {
  // A: 30 children, 11 counted; B: 5 counted of 5. At 20%: A counts 20, so 9 more statewide
  const districts = [
    { counts: { cur: { sped: 11 } }, iep: { cur: { child: 30, capped: 11 } } },
    { counts: { cur: { sped: 5 } }, iep: { cur: { child: 5, capped: 5 } } },
  ];
  it("says how many more students the cap counts statewide", () =>
    assert.deepEqual(formatCapNote(districts, 0.2), {
      text: "Counts 9 more students in special education in 2026-27",
      tone: "calc-up",
      added: 9,
    }));
  it("says nothing at current law", () =>
    assert.deepEqual(formatCapNote(districts, 0.11), { text: "", tone: "", added: 0 }));
});

describe("buildOutsideRow", () => {
  // 100 weighted students at $4,500 a target unit: 450,000 target dollars; ratio 2.5 at the estimate, 2.4 now
  const x = buildOutsideRow({ outside: 450000, ratio: 2.4 }, 2.5);
  it("funds the department's count at the estimate's ratio and at yours", () => {
    assert.equal(x.ode, 1125000);
    assert.ok(Math.abs(x.grant - 1080000) < 1e-6);
    assert.ok(Math.abs(x.change + 45000) < 1e-6);
  });
  it("gives the change per weighted student and the same figures in both views", () => {
    assert.ok(Math.abs(x.perWeighted + 450) < 1e-9);
    assert.equal(x.odeTotal, x.ode);
    assert.equal(x.total, x.grant);
    assert.equal(x.id, OUTSIDE_ID);
  });
});

describe("renderGroups percent", () => {
  it("shows a share that rounds to zero without a sign", () =>
    assert.match(
      renderGroups([{ name: "A", n: 1, up: 0, down: 0, none: 1, total: 0.4, pct: 0.00001 }]),
      /<td>0\.00%<\/td><\/tr>$/,
    ));
  it("colours the percent from its own rounded value, not the dollar change (#504)", () => {
    const html = renderGroups([{ name: "A", n: 1, up: 1, down: 0, none: 0, total: 5000, pct: 0.004 }]);
    assert.match(html, /<td class="calc-up">\+\$5,000<\/td><td>0\.00%<\/td><\/tr>$/);
    assert.match(
      renderGroups([{ name: "B", n: 1, up: 0, down: 1, none: 0, total: -5000, pct: -0.006 }]),
      /<td class="calc-down">−0\.01%<\/td><\/tr>$/,
    );
  });
});

describe("formatSumNote", () => {
  it("says $0-grant districts' local taxes pay for a rise in their formula amount", () =>
    assert.equal(
      formatSumNote([{ change: 100 }, { change: -150.4 }], { zeroFormula: 50.4, zeroGrants: 0 }),
      "The changes add up to −$50. The districts with a $0 grant get $50 more under the formula, and their own local taxes pay for it, so the formula's total stays the same.",
    ));
  it("splits the rise when a $0-grant district starts to get a grant", () =>
    // the "$0 district whose formula amount passes its local revenue" fixture in ssf-formula.test.js: E's formula
    // amount rises 2,000, 1,000 of it as a new grant; F loses 2,000; the changes add up to -1,000
    assert.equal(
      formatSumNote([{ change: 1000 }, { change: -2000 }], { zeroFormula: 2000, zeroGrants: 1000 }),
      "The changes add up to −$1,000. The districts with a $0 grant get $2,000 more under the formula in all, and $1,000 in new state grants, so their own local taxes cover $1,000 more and the formula's total stays the same.",
    ));
  it("says local taxes cover less when new grants pass the formula change", () =>
    // one $0-grant district's formula amount rises 150 and it gets a 150 grant; another's falls 50 and stays at $0
    assert.equal(
      formatSumNote([{ change: 150 }, { change: -100 }], { zeroFormula: 100, zeroGrants: 150 }),
      "The changes add up to +$50. The districts with a $0 grant get $100 more under the formula in all, and $150 in new state grants, so their own local taxes cover $50 less and the formula's total stays the same.",
    ));
  it("says state grants rise when $0-grant districts get less", () =>
    assert.equal(
      formatSumNote([{ change: 80 }, { change: -30 }], { zeroFormula: -50, zeroGrants: 0 }),
      "The changes add up to +$50. The districts with a $0 grant get $50 less under the formula, but a grant can't fall below $0, so the state's grants add up to $50 more and the formula's total stays the same.",
    ));
  it("splits a fall when a $0-grant district still starts to get a grant", () =>
    // one's formula amount falls 300, another's rises 100 and it gets a 100 grant: -200 in all, so local covers 300 less and the changes add up to +300
    assert.equal(
      formatSumNote([{ change: 400 }, { change: -100 }], { zeroFormula: -200, zeroGrants: 100 }),
      "The changes add up to +$300. The districts with a $0 grant get $200 less under the formula in all, and $100 in new state grants, so their own local taxes cover $300 less and the formula's total stays the same.",
    ));
  it("says only $0 when they add up", () =>
    assert.equal(
      formatSumNote([{ change: 0.2 }, { change: -0.1 }], { zeroFormula: 0, zeroGrants: 0 }),
      "The changes add up to $0.",
    ));
});

describe("computeOnTopAdded", () => {
  // A: 30 children, 11 counted, 2 approved above the cap (13 in all); B: 5 of 5. At 20%, A's 11 scales to 20, and
  // on top of it the 2 approved still count: 22 in all, 9 more than 13. B is never held back
  const districts = [
    { counts: { cur: { sped: 13 } }, iep: { cur: { child: 30, capped: 11 } } },
    { counts: { cur: { sped: 5 } }, iep: { cur: { child: 5, capped: 5 } } },
  ];
  it("adds the students a cap counts, with the approved ones on top", () =>
    assert.equal(computeOnTopAdded(districts, 0.2), 9));
  it("counts toward the cap in capNote: 20 in all, 7 more", () => assert.equal(formatCapNote(districts, 0.2).added, 7));
  it("never counts past the child count", () =>
    // no cap: A's 30 children plus 2 approved would be 32, so it stops at 30, 17 more; B stays at 5
    assert.equal(computeOnTopAdded(districts, Infinity), 17));
  it("costs the added students for two years at $4,500 times the ratio", () =>
    // 7 x 4,500 x 2.5 x 2 = 157,500
    assert.equal(computeCapCost(7, 2.5), 157500));
});

describe("buildWeightChips", () => {
  it("lists each weight that differs from current law", () =>
    assert.equal(
      buildWeightChips({ ...LAW, poverty: 0.5, small: 2 }, LAW),
      '<span class="calc-chip">Poverty: 0.25 → 0.50</span><span class="calc-chip">Small school corrections: 1.00 → 2.00</span>',
    ));
  it("says none at current law", () => assert.equal(buildWeightChips(LAW, LAW), "None: current law"));
  it("lists a changed special education cap", () => {
    assert.equal(buildWeightChips(LAW, LAW, 0.12), '<span class="calc-chip">Special education cap: 11% → 12%</span>');
    assert.ok(buildWeightChips(LAW, LAW, Infinity).includes("11% → No cap"));
    assert.equal(buildWeightChips(LAW, LAW, 0.11), "None: current law");
  });
});

describe("buildScatterPoints", () => {
  const rows = [
    { id: "a", name: "A", ode: 100, change: 10, odeTotal: 200, admw: 110, ext: 100 },
    { id: "b", name: "B", ode: 0, change: 0, odeTotal: 50, admw: 12, ext: 10 },
  ];
  const p = buildScatterPoints(rows, [
    { id: "a", admr: { cur: 50 } },
    { id: "b", admr: { cur: 5 } },
  ]);
  it("puts each district at its rise in weighted students and its change as a share of formula funding", () => {
    assert.equal(p.length, 1);
    assert.ok(Math.abs(p[0].x - 0.1) < 1e-12);
    assert.ok(Math.abs(p[0].y - 0.05) < 1e-12);
    assert.equal(p[0].admr, 50);
  });
});

describe("renderTip", () => {
  it("names the district with its change, share of funding and rise in weighted students", () =>
    assert.equal(
      renderTip({ name: "A & B", change: -1234.4, y: -0.0123, x: 0.031 }),
      "<strong>A &#38; B</strong><span>−$1,234, −1.2% of funding</span><span>Weighted students +3.1%</span>",
    ));
});

describe("renderSwarm", () => {
  const pts = [
    { name: "A & B", x: 0.1, y: 0.005, admr: 50, change: 10 },
    { name: "C", x: 0, y: -0.002, admr: 500, change: -10 },
    { name: "D", x: 0, y: -0.002, admr: 400, change: -8 },
  ];
  const svg = renderSwarm(pts, 600);
  const circles = (s) =>
    [...s.matchAll(/<circle cx="([\d.-]+)" cy="([\d.-]+)" r="([\d.]+)"/g)].map((m) => m.slice(1).map(Number));
  it("draws one dot per district on one axis, the change as a share of funding", () => {
    assert.equal(circles(svg).length, 3);
    assert.ok(svg.includes('data-i="0"') && svg.includes('data-i="2"'));
    assert.ok(svg.includes(">Change, % of funding<"));
    assert.ok(svg.includes(">+1.0%<") && svg.includes(">−1.0%<"));
  });
  it("stacks dots with the same value so they barely overlap", () => {
    const [c, d] = circles(svg).sort((a, b) => b[2] - a[2]);
    assert.equal(c[0], d[0]); // same value, same place along the axis
    assert.ok(Math.hypot(c[0] - d[0], c[1] - d[1]) >= 0.75 * (c[2] + d[2]));
  });
  it("draws a light line at every 1% of funding, so a wider scale shows more lines", () => {
    const wide = renderSwarm([{ name: "A", x: 0, y: 0.04, admr: 9, change: 1 }], 600); // scale ±5%: −5% to +5%
    assert.equal(wide.match(/class="minor"/g).length, 11);
    assert.equal(svg.match(/class="minor"/g).length, 3); // scale ±1%
  });
  it("overlaps dots by at most a quarter of the smaller radius, even when many districts share one value", () => {
    const pile = Array.from({ length: 150 }, (_, i) => ({
      name: `D${i}`,
      x: 0,
      y: -0.01,
      admr: 10 + i * 300,
      change: -1,
    }));
    const all = circles(renderSwarm([...pile, { name: "Up", x: 0, y: 0.02, admr: 50, change: 5 }], 600));
    for (const [i, a] of all.entries())
      for (const b of all.slice(i + 1))
        assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= a[2] + b[2] - 0.25 * Math.min(a[2], b[2]) - 0.2);
  });
  it("is an image with a text alternative", () => assert.match(svg, /^<svg[^>]* role="img" aria-label="[^"]+"/));
  it("at current law, draws every dot at zero in a row with a prompt and no labels", () => {
    const law = renderSwarm(
      [
        { name: "A", x: 0, y: 0, admr: 50, change: 0 },
        { name: "B", x: 0, y: 0, admr: 9, change: 0 },
      ],
      600,
    );
    const [a, b] = circles(law);
    assert.equal(a[1], b[1]);
    assert.ok(law.includes("Current law: no change."));
    assert.ok(!law.includes('class="lab"'));
  });
  it("snaps the scale to a step and pins outliers to the edge", () => {
    // 59 districts within ±0.8% and one at +50%: the scale snaps to ±1%, not ±50%
    const many = Array.from({ length: 59 }, (_, i) => ({
      name: `D${i}`,
      x: 0,
      y: ((i % 9) - 4) * 0.002,
      admr: 10,
      change: 1,
    }));
    const out = renderSwarm([...many, { name: "Tiny", x: 0, y: 0.5, admr: 5, change: 100 }], 600);
    assert.ok(out.includes(">+1.0%<") && !out.includes(">+50.0%<"));
    assert.equal(out.match(/class="out"/g).length, 1);
    assert.ok(out.includes("1 dot off the scale"));
  });
});

describe("findNearestDot", () => {
  // a pointer at (10, 0): A (r 2) is 10 away, B (r 3) is 4 away; a dot of r 35 at (40, 0) is 30 away, but holds it
  const dots = [
    { cx: 0, cy: 0, r: 2 },
    { cx: 14, cy: 0, r: 3 },
  ];
  it("takes the nearest dot within 16px", () => assert.equal(findNearestDot(dots, 10, 0), 1));
  it("finds none further than 16px", () => assert.equal(findNearestDot(dots, 100, 100), -1));
  it("takes a big dot the pointer is inside, past 16px", () =>
    assert.equal(findNearestDot([{ cx: 40, cy: 0, r: 35 }], 10, 0), 0));
});

describe("computeSummary share", () => {
  it("gives money shifted as a share of the formula's total", () =>
    // gains 100 and 300 of a 10,000 total: 4%
    assert.equal(
      computeSummary({ rows: [{ change: 100 }, { change: 300 }, { change: -50 }], holdHarmless: 50 }, 10000).share,
      0.04,
    ));
});

describe("buildSwarmLayout", () => {
  // two dots at +0.4% and −0.2%: the 98th-percentile share is 0.2%, which snaps up to a 1% scale. On a 600px box the
  // axis runs 12 to 588, so x = 12 + (y + 0.01) / 0.02 × 576: 415.2 and 242.4
  const s = buildSwarmLayout(
    [
      { name: "A", x: 0, y: 0.004, admr: 100, change: 10 },
      { name: "B", x: 0, y: -0.002, admr: 25, change: -5 },
    ],
    600,
  );
  it("snaps the scale and places each dot along it", () => {
    assert.equal(s.lim, 0.01);
    assert.deepEqual(
      s.placed.map((d) => [d.p.name, Number(d.cx.toFixed(1))]),
      [
        ["A", 415.2],
        ["B", 242.4],
      ],
    );
  });
  it("counts the moves and the dots off the scale", () => {
    assert.equal(s.up, 1);
    assert.equal(s.down, 1);
    assert.equal(s.outside, 0);
  });
});

describe("computeWeightEffects", () => {
  // Two districts of 100 ADMw at a $1,000 target, $200,000 to share, no transportation or local revenue: the funding
  // ratio is 1 and each grant $100,000. Only B has English learners, 20 in each year.
  const zero = { sped: 0, el: 0, poverty: 0, foster_nd: 0, pregnant_parenting: 0, small: 0 };
  const district = (id, el) => ({
    id,
    name: id,
    county: "",
    ext: 100,
    cur: 100,
    prior: 100,
    target: 1000,
    trans: 0,
    local: 0,
    ssf: 100000,
    gpg: 100000,
    counts: { cur: { ...zero, el }, prior: { ...zero, el } },
  });
  const model = { pot: 200000, ratio: 1, weights: LAW, districts: [district("A", 0), district("B", 20)] };
  const byKey = (list) => Object.fromEntries(list.map((x) => [x.key, x]));

  it("adds 0.1 to one weight at a time and finds the weighted students added, the money moved and its share", () => {
    // English learners 0.5 -> 0.6: B gains 20 × 0.1 = 2 weighted students, worth $2,000 at the ratio before (1). The ratio
    // falls to 200,000 ÷ 202,000, so B gets 102,000 × 200/202 = $100,990.10 and A $99,009.90: $990.10 moves, 50/101
    const el = byKey(computeWeightEffects(model, LAW)).el;
    assert.ok(Math.abs(el.students - 2) < 1e-9);
    assert.ok(Math.abs(el.moved - 100000 / 101) < 1e-6);
    assert.ok(Math.abs(el.share - 50 / 101) < 1e-9);
    assert.equal(el.up, 1);
    assert.equal(el.down, 1);
  });
  it("starts from the weights tried, not current law", () => {
    // at English learners 1.0, B has 110 weighted students and the ratio is 200/210; at 1.1, 112 and 200/212.
    // Worth of the 2 added: 2 × $1,000 × 200/210. Moved: B's gain, 200,000 × (112/212 − 110/210). Share: 50/106
    const el = byKey(computeWeightEffects(model, { ...LAW, el: 1 })).el;
    assert.ok(Math.abs(el.students - 2) < 1e-9);
    assert.ok(Math.abs(el.moved - 200000 * (112 / 212 - 110 / 210)) < 1e-6);
    assert.ok(Math.abs(el.share - 50 / 106) < 1e-9);
  });
  it("gives no share for a weight no student in the districts gets", () => {
    const sped = byKey(computeWeightEffects(model, LAW)).sped;
    assert.equal(sped.students, 0);
    assert.equal(sped.moved, 0);
    assert.equal(sped.share, null);
    assert.equal(sped.up + sped.down, 0);
  });
  it("lists every weight, largest share first, with no share last", () => {
    const keys = computeWeightEffects(model, LAW).map((x) => x.key);
    assert.equal(keys[0], "el");
    assert.equal(keys.length, 6);
  });
});

describe("renderWeightEffects", () => {
  it("writes a row per weight: name, weighted students added, money moved, share, more and less", () => {
    const html = renderWeightEffects([
      { key: "el", students: 2, moved: 990.1, share: 0.4950495, up: 1, down: 1 },
      { key: "sped", students: 0, moved: 0, share: null, up: 0, down: 0 },
    ]);
    assert.equal(
      html,
      '<tr><th scope="row">English learners</th><td>2</td><td>$990</td><td>50%</td><td>1</td><td>1</td></tr>' +
        '<tr><th scope="row">Special education</th><td>0</td><td>$0</td><td>–</td><td>0</td><td>0</td></tr>',
    );
  });
});

describe("renderWeightEffectsTable", () => {
  const html = renderWeightEffectsTable([], "x");
  it("names the table by its caption and gives the six column headings", () => {
    assert.match(html, /aria-labelledby="x-cap"><table class="calc-groups"><caption id="x-cap"/);
    assert.equal(html.match(/<th scope="col">/g).length, 6);
    assert.match(html, /<tbody id="x"><\/tbody>/);
  });
});
