// The formula calculator's functional core (#358): turns inputs and ssf-formula.js results into what the page shows.
// No DOM here; calculator.js reads the page, calls these and writes the results. Tested in test/calculator-core.test.js.

import { esc } from "./html.js";

const MARK = ' <a class="calc-fn" href="#calc-zero" aria-label="Why $0">*</a>';

export const usd = (v) => `$${Math.round(Math.abs(v)).toLocaleString("en-US")}`;
export const signed = (v) => (Math.round(v) === 0 ? "$0" : `${v > 0 ? "+" : "−"}${usd(v)}`);
// colour repeats the sign, never replaces it: blue for a gain, orange for a loss
export const tone = (v) => (v >= 1 ? ' class="calc-up"' : v <= -1 ? ' class="calc-down"' : "");

// each box's allowed range: 0 to 3 for a weight, 0.5 to 2 for the small school corrections' scale
export const range = (k) => (k === "small" ? [0.5, 2] : [0, 3]);

// values: each box's number (NaN when empty); a box outside its range keeps current law's weight and is named
export function readWeights(values, law) {
  const ok = (k) => Number.isFinite(values[k]) && values[k] >= range(k)[0] && values[k] <= range(k)[1];
  const invalid = Object.keys(law).filter((k) => !ok(k));
  const weights = Object.fromEntries(Object.keys(law).map((k) => [k, invalid.includes(k) ? law[k] : values[k]]));
  return { weights, invalid };
}

// result: calculate()'s output; the counts take changes of $1 or more, the dollar totals every change
export function summarize({ rows, holdHarmless, ratio }) {
  // money shifted = what every district gaining money gains
  const gain = rows.reduce((t, x) => t + Math.max(0, x.change), 0);
  const up = rows.filter((x) => x.change >= 1).length;
  const down = rows.filter((x) => x.change <= -1).length;
  return { gain, loss: holdHarmless, up, down, none: rows.length - up - down, ratio };
}

// a share as a signed percent: 0.0075 -> "+0.75%"
// (the sign comes from the rounded figure, so nothing shows "−0.00%")
const pct = (v, digits) => {
  const r = Number((v * 100).toFixed(digits));
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toFixed(digits)}%`;
};

// The weights that differ from current law, as chips
const CHIP = {
  sped: "Special education",
  el: "English learners",
  poverty: "Poverty",
  pregnant_parenting: "Pregnant and parenting",
  small: "Small school corrections",
};
export function weightChips(weights, law) {
  const changed = Object.keys(law).filter((k) => Math.abs(weights[k] - law[k]) >= 1e-9);
  if (!changed.length) return "None: current law";
  return changed
    .map((k) => `<span class="calc-chip">${CHIP[k]}: ${weightText(law[k])} → ${weightText(weights[k])}</span>`)
    .join("");
}

export const countText = (k, word) => `${k || "No"} district${k > 1 ? "s get" : " gets"} ${word}`;

// pot: the formula's total
export const spoken = (s, pot) =>
  `Money shifted ${usd(s.gain)}, ${(Math.abs(s.gain / pot) * 100).toFixed(2)}% of the total. Cost to hold every district harmless ${usd(s.loss)}. ${countText(s.up, "more")}, ${countText(s.down, "less").replace(/^No/, "no")}.`;

// the table's rows after the filter and sort
export function shown(rows, { query, key, dir }) {
  const q = query.trim().toLowerCase();
  return rows
    .filter((x) => !q || `${x.name} ${x.county}`.toLowerCase().includes(q))
    .sort(
      (a, b) =>
        (a.id === OUTSIDE_ID) - (b.id === OUTSIDE_ID) || // not a district, so it stays last
        dir * (typeof a[key] === "string" ? a[key].localeCompare(b[key]) : a[key] - b[key]),
    );
}

// numbers sort largest first on the first click; a second click on the same column flips it
export function nextSort({ key, dir }, clicked) {
  if (clicked === key) return { key, dir: -dir };
  return { key: clicked, dir: clicked === "name" || clicked === "county" ? 1 : -1 };
}

// The weighted students the department funds outside any district (calculate()'s outside, in target dollars at
// $4,500 each), as one more row: their count is held, so only the ratio moves their money
export const OUTSIDE_ID = "outside";
export function outsideRow({ outside, ratio }, odeRatio) {
  const ode = outside * odeRatio;
  const grant = outside * ratio;
  return {
    id: OUTSIDE_ID,
    name: "Programs outside districts",
    county: "Statewide",
    ode,
    grant,
    change: grant - ode,
    perWeighted: 4500 * (ratio - odeRatio),
    ext: outside / 4500,
    odeTotal: ode,
    total: grant,
  };
}

// under the table: what its changes add up to, which is the change in the $0-grant districts' formula amounts
// (shortcut: assumes no district with a grant is clipped to $0; none is at the weights tried in formula-check.js)
export function sumNote(rows) {
  const total = rows.reduce((t, x) => t + x.change, 0);
  if (Math.round(total) === 0) return "The changes add up to $0.";
  return total < 0
    ? `The changes add up to ${signed(total)}. The districts with a $0 grant get ${usd(total)} more under the formula, and their own local taxes pay for it, so the formula's total stays the same.`
    : `The changes add up to ${signed(total)}. The districts with a $0 grant get ${usd(total)} less under the formula, but a grant can't fall below $0, so the state's grants add up to ${usd(total)} more and the formula's total stays the same.`;
}

const OUTSIDE_NOTE = '<span class="calc-hint">Held at the department\'s ';

export const rowHtml = (x) =>
  x.id === OUTSIDE_ID
    ? `<tr class="calc-outside"><th scope="row">${esc(x.name)}${OUTSIDE_NOTE}${x.ext.toLocaleString("en-US", { maximumFractionDigits: 1 })} weighted students</span></th><td>${esc(x.county)}</td><td>${usd(x.ode)}</td><td>${usd(x.grant)}</td><td${tone(x.change)}>${signed(x.change)}</td><td${tone(x.change)}>${signed(x.perWeighted)}</td></tr>`
    : `<tr><th scope="row"><a href="#one-district-step-by-step" data-ex="${esc(x.id)}">${esc(x.name)}</a>${x.ode <= 0 ? MARK : ""}</th><td>${esc(x.county)}</td><td>${usd(x.ode)}</td><td>${usd(x.grant)}</td><td${tone(x.change)}>${signed(x.change)}</td><td${tone(x.change)}>${signed(x.perWeighted)}</td></tr>`;

const n4 = (v) => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const cents = (v) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// "The math"'s live worked example: one district (d, from the page's model), its calculate() row at your weights (x,
// at ratio) and at current law (law, at lawRatio), side by side
export function workedExample(d, x, ratio, law, lawRatio) {
  const local = d.local - (d.adj ?? 0);
  const grant = { label: "State School Fund grant", law: usd(law.grant), value: usd(x.grant), total: true };
  if (x.gpg + d.trans - local < 0) grant.note = "The grant is never less than $0.";
  const less = { label: "Less its local revenue", law: `− ${usd(local)}`, value: `− ${usd(local)}` };
  if (d.adj < 0) {
    less.label = "Less its local revenue, before the department's cap";
    less.note = '<a href="#calc-zero">See the note under the table</a>.';
  }
  return [
    { label: "Extended ADMw", law: n4(law.admw), value: n4(x.admw), total: true },
    {
      label: "Times its amount per ADMw",
      note: "$4,500, adjusted for teacher experience",
      law: `× ${cents(d.target)}`,
      value: `× ${cents(d.target)}`,
    },
    { label: "Times the funding ratio", law: `× ${lawRatio.toFixed(9)}`, value: `× ${ratio.toFixed(9)}` },
    { label: "General Purpose Grant", law: usd(law.gpg), value: usd(x.gpg), total: true },
    { label: "Plus its transportation grant", law: `+ ${usd(d.trans)}`, value: `+ ${usd(d.trans)}` },
    less,
    grant,
    { label: "Change", law: "", value: signed(x.change), tone: tone(x.change), total: true },
  ];
}

export const exampleHtml = (steps) =>
  steps
    .map(
      (x) =>
        `<tr${x.total ? ' class="calc-total"' : ""}><th scope="row">${esc(x.label)}${x.note ? `<span class="calc-hint">${x.note}</span>` : ""}</th><td>${x.law}</td><td${x.tone || ""}>${x.value}</td></tr>`,
    )
    .join("");

// a weight to 2 decimals, or to the precision typed when that's finer (the calculation uses it all)
const weightText = (v) => (Math.abs(v * 100 - Math.round(v * 100)) < 1e-9 ? v.toFixed(2) : String(+v.toFixed(6)));

const toneClass = (v) => (v > 0 ? "calc-up" : v < 0 ? "calc-down" : "");

// A weight against current law's, and the weighted students the change adds statewide (students: the 2026-27 count)
export function weightNote(weight, law, students) {
  const delta = weight - law;
  if (Math.abs(delta) < 1e-9) return { text: "", tone: "" };
  const sign = delta > 0 ? "+" : "−";
  const added = Math.round(Math.abs(delta) * students).toLocaleString("en-US");
  return {
    text: `${sign}${weightText(Math.abs(delta))} from current law, ${delta > 0 ? "adds" : "removes"} about ${added} weighted students ${delta > 0 ? "to" : "from"} the 2026-27 count`,
    tone: toneClass(delta),
  };
}

// The table's columns in either view: the state grant, or formula revenue (state grant plus local revenue), which is
// what the formula evens out
export const view = (rows, mode) =>
  mode === "formula"
    ? rows.map((x) => {
        const change = x.total - x.odeTotal;
        return { ...x, ode: x.odeTotal, grant: x.total, change, perWeighted: change / x.ext };
      })
    : rows;

export const LABELS = {
  sped: "Special education",
  el: "English learners",
  poverty: "Poverty",
  pregnant_parenting: "Pregnant and parenting",
  small: "Small school corrections, in ADMw",
};

// One district's students with extra weight, both years, and the weights in use
export const studentsHtml = (d, weights) =>
  Object.entries(LABELS)
    .map(
      ([k, label]) =>
        `<tr><th scope="row">${label}</th><td>${d.counts.cur[k].toFixed(2)}</td><td>${d.counts.prior[k].toFixed(2)}</td><td>${weightText(weights[k])}</td></tr>`,
    )
    .join("");

// "Who gains and loses": districts by size (ADMr, 2026-27) and by NCES locale type
const SIZES = [
  [250, "Under 250"],
  [1000, "250 to 999"],
  [5000, "1,000 to 4,999"],
  [20000, "5,000 to 19,999"],
  [Infinity, "20,000 or more"],
];
export const SIZE_NAMES = SIZES.map(([, name]) => name);
export const sizeOf = (admr) => SIZES.find(([max]) => admr < max)[1];
export const LOCALE_NAMES = ["City", "Suburb", "Town", "Rural"];
// NCES locale codes: 11-13 city, 21-23 suburb, 31-33 town, 41-43 rural
export const localeOf = (code) => LOCALE_NAMES[Math.floor(code / 10) - 1];

// rows: calculate()'s rows; groupOf: each row's group name; names: the groups in order (empty ones are left out)
export function groups(rows, groupOf, names) {
  return names
    .map((name) => {
      const g = rows.filter((_, i) => groupOf[i] === name);
      const up = g.filter((x) => x.change >= 1).length;
      const down = g.filter((x) => x.change <= -1).length;
      const total = g.reduce((t, x) => t + x.change, 0);
      // the change as a share of the group's formula funding (state grant plus local revenue), in percent
      const funding = g.reduce((t, x) => t + x.odeTotal, 0);
      return {
        name,
        n: g.length,
        up,
        down,
        none: g.length - up - down,
        total,
        pct: funding ? (total / funding) * 100 : 0,
      };
    })
    .filter((x) => x.n);
}

export const groupHtml = (list) =>
  list
    .map(
      (x) =>
        `<tr><th scope="row">${esc(x.name)}</th><td>${x.n}</td><td>${x.up}</td><td>${x.down}</td><td>${x.none}</td><td${tone(x.total)}>${signed(x.total)}</td><td${tone(x.total)}>${pct(x.pct / 100, 2)}</td></tr>`,
    )
    .join("");

// "Who gains and loses" chart: each district with a grant, at its rise in weighted students (x) and its change as a
// share of its formula funding (y); a $0-grant district doesn't move until its grant starts, so it's left out
export function scatterPoints(rows, districts) {
  return rows
    .map((x, i) => ({ ...x, admr: districts[i].admr }))
    .filter((x) => x.ode > 0)
    .map((x) => ({ name: x.name, change: x.change, admr: x.admr, x: x.admw / x.ext - 1, y: x.change / x.odeTotal }));
}

// the tick step (as a share) that gives at most `most` ticks across span
const tickStep = (span, most) =>
  [0.001, 0.0025, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5].find((s) => span / s <= most) ?? 1;

// the chart's hover and tap note for one dot
export const tipHtml = (p) =>
  `<strong>${esc(p.name)}</strong><span>${signed(p.change)}, ${pct(p.y, 1)} of funding</span><span>Weighted students ${pct(p.x, 1)}</span>`;

// the chart's scale steps, as shares; a value snaps up to the next one
const STEPS = [0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2];
const snap = (v) => (v <= 0 ? 0 : (STEPS.find((s) => s >= v - 1e-12) ?? Math.ceil(v)));
// the value at fraction f of the way through the sorted list (0 for an empty one)
const share = (values, f) => [...values].sort((a, b) => a - b)[Math.floor(f * (values.length - 1))] ?? 0;

// points: scatterPoints(); rise: the state's rise in weighted students (where a district's change is $0); width: px
export function scatterSvg(points, rise, boxWidth) {
  const width = Math.max(boxWidth, 280); // a hidden box measures 0
  const narrow = width < 500;
  const H = narrow ? 246 : 296;
  const [L, R, T, B] = [52, 10, 30, 40];
  // the scale snaps to a step, so it holds still while a weight changes a little, and fits 98% of districts: the
  // few tiny ones beyond sit on the edge, outlined (their true figures show on hover)
  const x0 = -snap(
    Math.max(
      -rise,
      -share(
        points.map((p) => p.x),
        0.02,
      ),
    ),
  );
  const x1 = snap(
    Math.max(
      rise,
      share(
        points.map((p) => p.x),
        0.98,
      ),
    ),
  );
  const xspan = x1 - x0 || 0.01;
  const lim =
    snap(
      share(
        points.map((p) => Math.abs(p.y)),
        0.98,
      ),
    ) || 0.01;
  const pin = (v, a, b) => Math.min(Math.max(v, a), b);
  const off = (p) => p.x < x0 || p.x > x1 || Math.abs(p.y) > lim;
  const X = (v) => L + ((pin(v, x0, x1) - x0) / xspan) * (width - L - R);
  const Y = (v) => T + ((lim - pin(v, -lim, lim)) / (2 * lim)) * (H - T - B);
  const most = Math.max(1, ...points.map((p) => p.admr));
  const r = (a) => Math.max(2.5, Math.sqrt(a / most) * (narrow ? 9 : 14));
  const fill = (p) => (p.change >= 1 ? "var(--blue)" : p.change <= -1 ? "#b35900" : "var(--muted)");
  const short = (name) => esc(name.replace(/ (SD|School District).*$/, ""));
  const line = (xa, ya, xb, yb, cls) =>
    `<line x1="${xa.toFixed(1)}" y1="${ya.toFixed(1)}" x2="${xb.toFixed(1)}" y2="${yb.toFixed(1)}" class="${cls}"/>`;
  const text = (x, y, s, anchor = "middle", cls = "") =>
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}"${cls ? ` class="${cls}"` : ""}>${s}</text>`;
  const outside = points.filter(off).length;
  // the y axis title sits above the axis, level, so it reads on a phone
  let g = text(4, 12, "Change, % of funding", "start");
  const moved = points.some((p) => Math.abs(p.change) >= 1);
  for (const v of [lim, 0, -lim])
    g += line(L, Y(v), width - R, Y(v), v ? "grid" : "zero") + text(L - 6, Y(v) + 4, pct(v, 1), "end");
  const s = tickStep(xspan, narrow ? 3 : 6);
  for (let k = Math.ceil(x0 / s); k * s <= x1 + 1e-12; k++)
    g += text(X(k * s), H - B + 16, pct(k * s, s < 0.01 ? 2 : 0), X(k * s) > width - R - 24 ? "end" : "middle");
  g += text(
    (L + width - R) / 2,
    H - 4,
    (narrow ? "Change in weighted students" : "Change in the district's weighted student count") +
      (outside && !narrow ? ` · ${outside} dot${outside > 1 ? "s" : ""} off the scale, on the edge` : ""),
  );
  // a phone has no room beside the axis title: top left, where losers never sit
  if (outside && narrow) g += text(L + 4, T + 10, `${outside} off the scale`, "start");
  if (moved)
    g +=
      line(X(rise), T, X(rise), H - B, "state") +
      text(X(rise) + 4, H - B - 6, `State average ${pct(rise, 1)}`, "start"); // bottom right of the line: gainers sit above zero there
  // biggest districts first, so the small dots sit on top
  g += points
    .map((p, i) => [p, i])
    .sort(([a], [b]) => b.admr - a.admr)
    .map(
      ([p, i]) =>
        `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${r(p.admr).toFixed(1)}" fill="${fill(p)}"${off(p) ? ' class="out"' : ""} data-i="${i}"/>`,
    )
    .join("");
  if (!moved)
    g += text(
      L + 8,
      T + 14,
      narrow ? "Current law: no change." : "Current law: no change. Change a weight above to move the dots.",
      "start",
    );
  else {
    const big = points.reduce((a, b) => (b.admr > a.admr ? b : a));
    const hi = points.reduce((a, b) => (b.y > a.y ? b : a));
    const lo = points.reduce((a, b) => (b.y < a.y ? b : a));
    // a phone has no room for a third label beside the highest and lowest
    if (!narrow) g += text(X(big.x), Y(big.y) + r(big.admr) + 13, short(big.name), "middle", "lab");
    if (hi !== big) g += text(X(hi.x) - r(hi.admr) - 4, Y(hi.y) + 4, `${short(hi.name)} ${pct(hi.y, 1)}`, "end", "lab");
    if (lo !== big)
      g += text(X(lo.x) + r(lo.admr) + 4, Y(lo.y) + 4, `${short(lo.name)} ${pct(lo.y, 1)}`, "start", "lab");
  }
  const up = points.filter((p) => p.change >= 1).length;
  const down = points.filter((p) => p.change <= -1).length;
  const label = `One dot per district with a grant: ${up} get more and ${down} get less. Districts whose weighted student count grows faster than the state average, ${pct(rise, 1)}, get more.`;
  return `<svg class="calc-scatter" viewBox="0 0 ${width} ${H}" role="img" aria-label="${esc(label)}">${g}</svg>`;
}
