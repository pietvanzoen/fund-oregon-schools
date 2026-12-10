// The formula calculator's functional core (#358): everything the page does that isn't reading or writing the DOM
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  balance,
  balanceHtml,
  countText,
  exampleHtml,
  nextSort,
  readWeights,
  rowHtml,
  shown,
  signed,
  spoken,
  studentsHtml,
  summarize,
  tone,
  usd,
  view,
  workedExample,
} from "../src/assets/calculator-core.js";

const LAW = { sped: 1, el: 0.5, poverty: 0.25, pregnant_parenting: 1 };

describe("readWeights", () => {
  it("takes every number from 0 to 3", () => {
    const r = readWeights({ sped: 0, el: 3, poverty: 0.4, pregnant_parenting: 1.25 }, LAW);
    assert.deepEqual(r.weights, { sped: 0, el: 3, poverty: 0.4, pregnant_parenting: 1.25 });
    assert.deepEqual(r.invalid, []);
  });
  it("keeps current law's weight for an empty or out-of-range box, and names it", () => {
    const r = readWeights({ sped: Number.NaN, el: 3.5, poverty: -0.1, pregnant_parenting: 2 }, LAW);
    assert.deepEqual(r.weights, { sped: 1, el: 0.5, poverty: 0.25, pregnant_parenting: 2 });
    assert.deepEqual(r.invalid, ["sped", "el", "poverty"]);
  });
});

describe("summarize", () => {
  const rows = [{ change: 100.4 }, { change: 0.6 }, { change: -0.4 }, { change: -50 }, { change: 0 }];
  const s = summarize({ rows, holdHarmless: 50.4, ratio: 2.5 });
  it("sums every increase, even under $1, and takes the reduction from the formula", () => {
    assert.equal(s.gain, 101);
    assert.equal(s.loss, 50.4);
  });
  it("counts only changes of $1 or more", () => {
    assert.equal(s.up, 1);
    assert.equal(s.down, 1);
  });
  it("carries the ratio", () => assert.equal(s.ratio, 2.5));
  it("carries where the difference between the totals went, and what's left over", () => {
    const b = summarize({ rows, holdHarmless: 50.4, ratio: 2.5, outsideTaken: 40, zeroTaken: 10 });
    assert.equal(b.outside, 40);
    assert.equal(b.zero, 10);
    assert.ok(Math.abs(b.other - 0.6) < 1e-9);
  });
});

describe("text", () => {
  it("formats dollars without a sign", () => {
    assert.equal(usd(1234567.6), "$1,234,568");
    assert.equal(usd(-5), "$5");
  });
  it("signs changes, with a true minus, and calls anything under 50 cents $0", () => {
    assert.equal(signed(1500), "+$1,500");
    assert.equal(signed(-1500), "−$1,500");
    assert.equal(signed(0.4), "$0");
  });
  it("tints a change of $1 or more: blue up, orange down", () => {
    assert.equal(tone(1), ' class="calc-up"');
    assert.equal(tone(-1), ' class="calc-down"');
    assert.equal(tone(0.9), "");
  });
  it("counts districts in words that agree", () => {
    assert.equal(countText(0, "more"), "No district gets more");
    assert.equal(countText(1, "less"), "1 district gets less");
    assert.equal(countText(31, "more"), "31 districts get more");
  });
  it("speaks one summary", () => {
    assert.equal(
      spoken({ gain: 1000, loss: 900, up: 2, down: 1, ratio: 2.586196751 }),
      "Increased funding $1,000, 2 districts get more. Reduced funding $900, 1 district gets less. $11,638 per weighted student.",
    );
  });
});

describe("shown", () => {
  const rows = [
    { name: "Baker SD 5J", county: "Baker", change: 5 },
    { name: "Adel SD 21", county: "Lake", change: -9 },
    { name: "Lake County SD 7", county: "Lake", change: 1 },
  ];
  it("filters on district or county, ignoring case and spaces around the query", () => {
    assert.deepEqual(
      shown(rows, { query: " LAKE ", key: "name", dir: 1 }).map((r) => r.name),
      ["Adel SD 21", "Lake County SD 7"],
    );
  });
  it("sorts text A to Z and numbers by value, either way", () => {
    assert.deepEqual(
      shown(rows, { query: "", key: "name", dir: 1 }).map((r) => r.name),
      ["Adel SD 21", "Baker SD 5J", "Lake County SD 7"],
    );
    assert.deepEqual(
      shown(rows, { query: "", key: "change", dir: -1 }).map((r) => r.change),
      [5, 1, -9],
    );
  });
  it("leaves the rows it was given alone", () => {
    shown(rows, { query: "", key: "change", dir: 1 });
    assert.equal(rows[0].name, "Baker SD 5J");
  });
});

describe("nextSort", () => {
  it("sorts a new text column A to Z and a new number column largest first", () => {
    assert.deepEqual(nextSort({ key: "name", dir: 1 }, "county"), { key: "county", dir: 1 });
    assert.deepEqual(nextSort({ key: "name", dir: 1 }, "change"), { key: "change", dir: -1 });
  });
  it("flips the column already sorted", () => {
    assert.deepEqual(nextSort({ key: "change", dir: -1 }, "change"), { key: "change", dir: 1 });
  });
});

describe("rowHtml", () => {
  const row = { id: "7", name: "A & B SD", county: "Lake", ode: 1000, grant: 1200, change: 200, perWeighted: 2 };
  it("escapes names, links each to its worked example and tints both change cells", () => {
    assert.equal(
      rowHtml(row),
      '<tr><th scope="row"><a href="#one-district-step-by-step" data-ex="7">A &#38; B SD</a></th><td>Lake</td><td>$1,000</td><td>$1,200</td><td class="calc-up">+$200</td><td class="calc-up">+$2</td></tr>',
    );
  });
  it("marks a district the estimate gives $0 with the footnote", () => {
    const html = rowHtml({ ...row, ode: 0, grant: 0, change: 0, perWeighted: 0 });
    assert.match(html, /^<tr><th scope="row"><a href="#one-district-step-by-step" data-ex="7">A &#38; B SD<\/a> <a class="calc-fn" href="#calc-zero" aria-label="Why \$0">\*<\/a><\/th>/);
  });
});

describe("workedExample", () => {
  const F = { ext: 10, target: 1000, trans: 500, local: 4000, ssf: 6000 };
  const steps = workedExample(F, { admw: 10.5, gpg: 8400, grant: 4900, ode: 6000, change: -1100 }, 0.8);
  it("walks from the department's ADMw to the grant, one operation a row, then compares it with the estimate", () => {
    assert.deepEqual(
      steps.map((x) => x.value),
      ["10.0000", "+0.5000", "10.5000", "× $1,000.00", "× 0.800000000", "$8,400", "+ $500", "− $4,000", "$4,900", "$6,000", "−$1,100"],
    );
  });
  it("marks the subtotals and the grant", () => {
    assert.deepEqual(
      steps.filter((x) => x.total).map((x) => x.value),
      ["10.5000", "$8,400", "$4,900"],
    );
  });
  it("names a fall in weighted students with a true minus", () => {
    assert.equal(workedExample(F, { admw: 9.75, gpg: 0, grant: 0 }, 1)[1].value, "−0.2500");
  });
  it("says when the grant would be below $0", () => {
    const low = workedExample({ ...F, local: 9000 }, { admw: 10, gpg: 8000, grant: 0 }, 0.8);
    assert.match(low[8].note, /never less than \$0/);
  });
  it("uses a capped district's local revenue before the department's cap, and says so", () => {
    const zero = workedExample({ ...F, ssf: 0, adj: -500 }, { admw: 10, gpg: 8000, grant: 4000 }, 0.8);
    assert.equal(zero[7].value, "− $4,500");
    assert.match(zero[7].label, /before the department's cap/);
    assert.match(zero[7].note, /calc-zero/);
  });
  it("has no note otherwise", () => assert.equal(steps[8].note, undefined));
  it("renders a row per step, subtotals bold", () => {
    const html = exampleHtml(steps);
    assert.equal(html.match(/<tr/g).length, 11);
    assert.ok(html.includes('<td class="calc-down">−$1,100</td>'));
    assert.equal(html.match(/class="calc-total"/g).length, 3);
    assert.ok(html.includes("<td>× 0.800000000</td>"));
  });
});

describe("balance", () => {
  const sum = (b) => b.items.reduce((t, x) => t + x.value, 0);
  it("gives the difference and what each group outside the table gave up, from its side", () => {
    const b = balance({ gain: 6000, loss: 1000, outside: 4000, zero: 1000 });
    assert.equal(b.value, 5000);
    assert.deepEqual(
      b.items.map((x) => [x.label, x.value]),
      [
        ["Students funded outside the district pages", -4000],
        ["Districts with a $0 grant, whose local taxes cover the change", -1000],
      ],
    );
  });
  it("shows the groups gaining when the districts lose", () => {
    const b = balance({ gain: 100, loss: 130, outside: -25, zero: -5 });
    assert.equal(b.value, -30);
    assert.deepEqual(
      b.items.map((x) => x.value),
      [25, 5],
    );
  });
  it("adds a rounding line only when the shown dollars need one, so they always balance", () => {
    for (const x of [
      { gain: 54.55, loss: 36.36, outside: 18.18, zero: 0.01 },
      { gain: 1000.5, loss: 2000.49, outside: -700.5, zero: -299.5 },
      { gain: 106784526.92, loss: 103686067.92, outside: 2524370.58, zero: 574088.36 },
    ]) {
      const b = balance(x);
      assert.equal(-sum(b), b.value);
    }
    assert.equal(balance({ gain: 54.55, loss: 36.36, outside: 18.18, zero: 0 }).items.at(-1).label, "Rounding");
    assert.equal(balance({ gain: 6000, loss: 1000, outside: 4000, zero: 1000 }).items.length, 2);
  });
  it("renders the list with signed dollars", () => {
    const html = balanceHtml(balance({ gain: 6000, loss: 1000, outside: 4000, zero: 1000 }).items);
    assert.ok(html.startsWith("<ul"));
    assert.ok(html.includes("Students funded outside the district pages: −$4,000"));
  });
});

describe("view", () => {
  const rows = [{ id: "1", ode: 0, grant: 300, change: 300, perWeighted: 30, ext: 10, odeFormula: 1000, formula: 1100 }];
  it("leaves the state grant view alone", () => assert.equal(view(rows, "grant"), rows));
  it("shows formula revenue, state plus local, in the same columns", () => {
    const [x] = view(rows, "formula");
    assert.deepEqual([x.ode, x.grant, x.change, x.perWeighted], [1000, 1100, 100, 10]);
    assert.equal(rows[0].ode, 0);
  });
  it("drops the $0 footnote marker there, since the state grant isn't shown", () => {
    assert.ok(!rowHtml({ name: "A", county: "", ...view(rows, "formula")[0] }).includes("calc-fn"));
  });
});

describe("studentsHtml", () => {
  const d = {
    counts: {
      cur: { sped: 10.5, el: 0, poverty: 20, pregnant_parenting: 1 },
      prior: { sped: 11, el: 2, poverty: 19, pregnant_parenting: 0 },
    },
  };
  const html = studentsHtml(d, { sped: 1.5, el: 0.5, poverty: 0.25, pregnant_parenting: 1 });
  it("lists each weight's students in both years with the weight in use", () => {
    assert.equal(html.match(/<tr/g).length, 4);
    assert.ok(html.includes("<th scope=\"row\">Special education</th><td>10.50</td><td>11.00</td><td>1.50</td>"));
  });
});
