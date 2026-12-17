// pattern: functional core
// The formula calculator's functional core (#358): turns inputs and ssf-formula.js results into what the page shows.
// No DOM here; calculator.js reads the page, calls these and writes the results. Tested in test/calculator-core.test.js.

import { esc } from "./html.js";
import { countedSped, LAW_CAP, spedCount, sum } from "./ssf-formula.js";

const MARK = ' <a class="calc-fn" href="#calc-zero" aria-label="Why $0">*</a>';

export const usd = (v) => `$${Math.round(Math.abs(v)).toLocaleString("en-US")}`;
// a change's direction as shown, rounded to the dollar: 1 up, −1 down, 0 for "$0"
export const direction = (v) => (Math.round(Math.abs(v)) === 0 ? 0 : Math.sign(v));
export const signed = (v) => (direction(v) === 0 ? "$0" : `${v > 0 ? "+" : "−"}${usd(v)}`);
// colour repeats the sign, never replaces it: blue for a gain, orange for a loss
export const tone = (v) => (direction(v) > 0 ? ' class="calc-up"' : direction(v) < 0 ? ' class="calc-down"' : "");

// each box's allowed range: 0 to 3 for a weight, 0.5 to 2 for the small school corrections' scale
export const range = (k) => (k === "small" ? [0.5, 2] : [0, 3]);

// values: each box's number (NaN when empty); a box outside its range keeps current law's weight and is named
export function readWeights(values, law) {
  const ok = (k) => Number.isFinite(values[k]) && values[k] >= range(k)[0] && values[k] <= range(k)[1];
  const invalid = Object.keys(law).filter((k) => !ok(k));
  const weights = Object.fromEntries(Object.keys(law).map((k) => [k, invalid.includes(k) ? law[k] : values[k]]));
  return { weights, invalid };
}

// how many changes go up and down, as shown
const ups = (list) => list.filter((x) => direction(x.change) > 0).length;
const downs = (list) => list.filter((x) => direction(x.change) < 0).length;

// result: calculate()'s output; the counts take changes that show as $1 or more, the dollar totals every change
export function summarize({ rows, holdHarmless, ratio }) {
  // money shifted = what every district gaining money gains
  const gain = rows.reduce((t, x) => t + Math.max(0, x.change), 0);
  const up = ups(rows);
  const down = downs(rows);
  return { gain, loss: holdHarmless, up, down, none: rows.length - up - down, ratio };
}

// a share as a signed percent: 0.0075 -> "+0.75%"
// (the sign comes from the rounded figure, so nothing shows "−0.00%")
const pct = (v, digits) => {
  const r = Number((v * 100).toFixed(digits));
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toFixed(digits)}%`;
};

// The special education cap box: a percent of ADMr, or "none"
export const capValue = (cap) => (cap === Infinity ? "none" : String(Math.round(cap * 100)));
export const readCap = (value) => (value === "none" ? Infinity : Number(value) / 100);
const capText = (cap) => (cap === Infinity ? "No cap" : `${Math.round(cap * 100)}%`);

// The weights that differ from current law, as chips
const CHIP = {
  sped: "Special education",
  el: "English learners",
  poverty: "Poverty",
  pregnant_parenting: "Pregnant and parenting",
  small: "Small school corrections",
};
export function weightChips(weights, law, cap = LAW_CAP) {
  const changed = Object.keys(law).filter((k) => Math.abs(weights[k] - law[k]) >= 1e-9);
  const chips = changed.map(
    (k) => `<span class="calc-chip">${CHIP[k]}: ${weightText(law[k])} → ${weightText(weights[k])}</span>`,
  );
  if (cap !== LAW_CAP)
    chips.push(`<span class="calc-chip">Special education cap: ${capText(LAW_CAP)} → ${capText(cap)}</span>`);
  return chips.join("") || "None: current law";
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

// under the table: what its changes add up to, the $0-grant districts' formula change less their new grants
// shortcut: assumes no district with a grant is clipped to $0; none is at the weights tried in formula-check.js
export function sumNote(rows, { zeroFormula, zeroGrants }) {
  const total = rows.reduce((t, x) => t + x.change, 0);
  const sums = `The changes add up to ${signed(total)}.`;
  if (direction(total) === 0) return sums;
  // some start to get a grant: what their local taxes cover moves by the formula change less the new grants
  if (direction(zeroGrants) !== 0) {
    const local = zeroFormula - zeroGrants;
    return `${sums} The districts with a $0 grant get ${usd(zeroFormula)} ${zeroFormula < 0 ? "less" : "more"} under the formula in all, and ${usd(zeroGrants)} in new state grants, so their own local taxes cover ${usd(local)} ${local < 0 ? "less" : "more"} and the formula's total stays the same.`;
  }
  return zeroFormula < 0
    ? `${sums} The districts with a $0 grant get ${usd(zeroFormula)} less under the formula, but a grant can't fall below $0, so the state's grants add up to ${usd(zeroFormula)} more and the formula's total stays the same.`
    : `${sums} The districts with a $0 grant get ${usd(zeroFormula)} more under the formula, and their own local taxes pay for it, so the formula's total stays the same.`;
}

const OUTSIDE_NOTE = '<span class="calc-hint">Held at the department\'s ';

export const rowHtml = (x) =>
  x.id === OUTSIDE_ID
    ? `<tr class="calc-outside"><th scope="row">${esc(x.name)}${OUTSIDE_NOTE}${x.ext.toLocaleString("en-US", { maximumFractionDigits: 1 })} weighted students</span></th><td>${esc(x.county)}</td><td>${usd(x.ode)}</td><td>${usd(x.grant)}</td><td${tone(x.change)}>${signed(x.change)}</td><td${tone(x.perWeighted)}>${signed(x.perWeighted)}</td></tr>`
    : `<tr><th scope="row"><a href="#one-district-step-by-step" data-ex="${esc(x.id)}">${esc(x.name)}</a>${x.ode <= 0 ? MARK : ""}</th><td>${esc(x.county)}</td><td>${usd(x.ode)}</td><td>${usd(x.grant)}</td><td${tone(x.change)}>${signed(x.change)}</td><td${tone(x.perWeighted)}>${signed(x.perWeighted)}</td></tr>`;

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
export const studentsHtml = (d, weights, cap = LAW_CAP) =>
  Object.entries(LABELS)
    .map(([k, label]) => {
      const [cur, prior] =
        k === "sped"
          ? [countedSped(d, "cur", cap), countedSped(d, "prior", cap)]
          : [d.counts.cur[k], d.counts.prior[k]];
      const row = `<tr><th scope="row">${label}</th><td>${cur.toFixed(2)}</td><td>${prior.toFixed(2)}</td><td>${weightText(weights[k])}</td></tr>`;
      if (k !== "sped" || !d.iep) return row;
      return `${row}<tr><th scope="row">Special education, before the cap</th><td>${d.iep.cur.child.toFixed(2)}</td><td>${d.iep.prior.child.toFixed(2)}</td><td></td></tr>`;
    })
    .join("");

// Each group's 2026-27 students statewide (keys: the groups), special education counted at the cap
export const studentCounts = (districts, keys, cap = LAW_CAP) =>
  Object.fromEntries(
    keys.map((k) => [
      k,
      districts.reduce((t, d) => t + (k === "sped" ? countedSped(d, "cur", cap) : d.counts.cur[k]), 0),
    ]),
  );

// Students a cap adds in 2026-27 if approved students count on top of it, not toward it (the cap paragraph)
export const onTopAdded = (districts, cap) =>
  sum(districts, ({ iep: { cur }, counts }) => {
    const sped = counts.cur.sped;
    const counted = spedCount(cur.child, cur.capped, cur.capped, cap) + sped - cur.capped;
    return Math.max(sped, Math.min(cur.child, counted)) - sped;
  });
// Two years of added students at the 2026-27 amount per weighted student, $4,500 times the funding ratio
export const capCost = (added, ratio) => added * 4500 * ratio * 2;

// The cap against current law's: special education students it adds to the 2026-27 count statewide
export function capNote(districts, cap) {
  const added = districts.reduce((t, d) => t + countedSped(d, "cur", cap) - d.counts.cur.sped, 0);
  if (Math.round(added) === 0) return { text: "", tone: "", added };
  return {
    text: `Counts ${Math.round(added).toLocaleString("en-US")} more students in special education in 2026-27`,
    tone: "calc-up",
    added,
  };
}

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
      const up = ups(g);
      const down = downs(g);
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

// the chart's hover and tap note for one dot
export const tipHtml = (p) =>
  `<strong>${esc(p.name)}</strong><span>${signed(p.change)}, ${pct(p.y, 1)} of funding</span><span>Weighted students ${pct(p.x, 1)}</span>`;

// the chart's scale steps, as shares; a value snaps up to the next one
const STEPS = [0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2];
const snap = (v) => (v <= 0 ? 0 : (STEPS.find((s) => s >= v - 1e-12) ?? Math.ceil(v)));
// the value at fraction f of the way through the sorted list (0 for an empty one)
const share = (values, f) => [...values].sort((a, b) => a - b)[Math.floor(f * (values.length - 1))] ?? 0;

// "Who gains and loses" chart: a beeswarm. Each district with a grant sits along one axis at its change as a share of
// its formula funding, sized by resident students; dots that would overlap stack up and down.
// points: scatterPoints(); width: the box's width in px
export function swarmSvg(points, boxWidth) {
  const width = Math.max(boxWidth, 280); // a hidden box measures 0
  const narrow = width < 500;
  const [L, R, T] = [12, 12, 46];
  // the scale snaps to a step, so it holds still while a weight changes a little, and fits 98% of districts: the
  // few tiny ones beyond sit on the edge, outlined (their true figures show on hover)
  const lim =
    snap(
      share(
        points.map((p) => Math.abs(p.y)),
        0.98,
      ),
    ) || 0.01;
  const off = (p) => Math.abs(p.y) > lim;
  const X = (v) => L + ((Math.min(Math.max(v, -lim), lim) + lim) / (2 * lim)) * (width - L - R);
  const most = Math.max(1, ...points.map((p) => p.admr));
  const moved = points.some((p) => direction(p.change) !== 0);
  // biggest first, each at the nearest free height above or below the middle; at current law, one row at zero.
  // When many districts share a value the stack grows tall, so the dots shrink until it fits.
  const tallest = narrow ? 80 : 110;
  const lay = (size) => {
    const placed = [];
    for (const [p, i] of points.map((p, i) => [p, i]).sort(([a], [b]) => b.admr - a.admr)) {
      const at = { p, i, cx: X(p.y), r: 2.5 + Math.sqrt(p.admr / most) * size, cy: 0 };
      // each dot it could touch rules out a band of heights; take the free height nearest the middle
      const bands = placed.flatMap((q) => {
        const gap = q.r + at.r - 0.25 * Math.min(q.r, at.r);
        const dx = Math.abs(q.cx - at.cx);
        return dx < gap ? [[q.cy - Math.sqrt(gap ** 2 - dx ** 2), q.cy + Math.sqrt(gap ** 2 - dx ** 2)]] : [];
      });
      const free = (y) => bands.every(([lo, hi]) => y <= lo || y >= hi);
      if (moved) at.cy = [0, ...bands.flat()].sort((a, b) => Math.abs(a) - Math.abs(b)).find(free) ?? 0;
      placed.push(at);
    }
    return placed;
  };
  // 2.5px plus a part that grows with resident students, so even the smallest districts differ in size
  let size = narrow ? 14 : 22;
  let placed = lay(size);
  // dots never overlap: a tall stack first shrinks the dots a little, then the plot grows; past twice its usual
  // height the dots shrink further (to 2.5px at the least) before it grows again
  const extent = () => Math.max(...placed.map((d) => Math.abs(d.cy) + d.r));
  const shrink = (floor, limit) => {
    while (size > floor && extent() > limit) {
      size = Math.max(floor, size * 0.8);
      placed = lay(size);
    }
  };
  shrink(size * 0.6, tallest);
  shrink(1, 1.5 * tallest);
  // the plot keeps at least one height, so it doesn't jump while typing at ordinary weights
  const half = Math.max(tallest, extent());
  const [top, bottom] = [-half, half];
  const mid = T - top + 6;
  const base = mid + bottom + 8; // the axis line, under the lowest dot
  const H = base + 40;
  const fill = (p) => (direction(p.change) > 0 ? "var(--blue)" : direction(p.change) < 0 ? "#b35900" : "var(--muted)");
  const short = (name) => esc(name.replace(/ (SD|School District).*$/, ""));
  const line = (xa, ya, xb, yb, cls) =>
    `<line x1="${xa.toFixed(1)}" y1="${ya.toFixed(1)}" x2="${xb.toFixed(1)}" y2="${yb.toFixed(1)}" class="${cls}"/>`;
  const text = (x, y, s, anchor = "middle", cls = "") =>
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}"${cls ? ` class="${cls}"` : ""}>${s}</text>`;
  const outside = points.filter(off).length;
  let g = text(4, 12, "Change, % of funding", "start");
  // a light line at every 1% (5% or 10% once lines would sit closer than 4px), so a wider scale reads as wider
  const step = [0.01, 0.05, 0.1].find((v) => (v * (width - L - R)) / (2 * lim) >= 4) ?? 0.1;
  for (let k = Math.ceil(-lim / step - 1e-9); k * step <= lim + 1e-9; k++)
    g += line(X(k * step), T - 8, X(k * step), base, "minor");
  for (const v of narrow ? [-lim, 0, lim] : [-lim, -lim / 2, 0, lim / 2, lim]) {
    g += line(X(v), T - 8, X(v), base, v ? "grid" : "zero");
    g += text(X(v), base + 16, pct(v, 1), v === -lim ? "start" : v === lim ? "end" : "middle");
  }
  if (outside)
    g += text(
      (L + width - R) / 2,
      H - 4,
      `${outside} dot${outside > 1 ? "s" : ""} off the scale${narrow ? "" : ", on the edge"}`,
    );
  if (!moved)
    g += text(
      L + 4,
      T,
      narrow ? "Current law: no change." : "Current law: no change. Change a weight above to move the dots.",
      "start",
    );
  g += placed
    .map(
      (d) =>
        `<circle cx="${d.cx.toFixed(1)}" cy="${(mid + d.cy).toFixed(1)}" r="${d.r.toFixed(1)}" fill="${fill(d.p)}"${off(d.p) ? ' class="out"' : ""} data-i="${d.i}"/>`,
    )
    .join("");
  if (moved && placed.length) {
    // highest and lowest in the top corners, clear of the dots; the biggest district under its dot on a wide screen
    const hi = placed.reduce((a, b) => (b.p.y > a.p.y ? b : a));
    const lo = placed.reduce((a, b) => (b.p.y < a.p.y ? b : a));
    g += text(width - R, 30, `${short(hi.p.name)} ${pct(hi.p.y, 1)}`, "end", "lab");
    g += text(L, 30, `${short(lo.p.name)} ${pct(lo.p.y, 1)}`, "start", "lab");
    const big = placed[0];
    if (!narrow) g += text(big.cx, mid + big.cy + big.r + 13, short(big.p.name), "middle", "lab");
  }
  const up = ups(points);
  const down = downs(points);
  const label = `One dot per district with a grant, placed by its change as a share of its funding: ${up} get more and ${down} get less.`;
  return `<svg class="calc-scatter" viewBox="0 0 ${width} ${H}" role="img" aria-label="${esc(label)}">${g}</svg>`;
}
