// pattern: functional core
// The formula calculator's numbers (#358, #484): data in, data out, no text or HTML. calculator-view.js formats them;
// calculator.js reads the page, calls both and writes the results. Tested in test/calculator-core.test.js.

import { BASE_TARGET, countedSped, LAW_CAP, spedCount, sum } from "./ssf-formula.js";

// a change's direction as shown, rounded to the dollar: 1 up, −1 down, 0 for "$0"
export const direction = (v) => (Math.round(Math.abs(v)) === 0 ? 0 : Math.sign(v));

// how many changes go up and down, as shown
export const moves = (list) => ({
  up: list.filter((x) => direction(x.change) > 0).length,
  down: list.filter((x) => direction(x.change) < 0).length,
});

// the changes added up
export const changeTotal = (rows) => sum(rows, (x) => x.change);
// how much more of their formula amounts the $0-grant districts' local taxes cover (calculate()'s zero* figures)
export const localCovers = ({ zeroFormula, zeroGrants }) => zeroFormula - zeroGrants;

// each box's allowed range: 0 to 3 for a weight, 0.5 to 2 for the small school corrections' scale
export const range = (k) => (k === "small" ? [0.5, 2] : [0, 3]);

// values: each box's number (NaN when empty); a box outside its range keeps current law's weight and is named
export function readWeights(values, law) {
  const ok = (k) => Number.isFinite(values[k]) && values[k] >= range(k)[0] && values[k] <= range(k)[1];
  const invalid = Object.keys(law).filter((k) => !ok(k));
  const weights = Object.fromEntries(Object.keys(law).map((k) => [k, invalid.includes(k) ? law[k] : values[k]]));
  return { weights, invalid };
}

// result: calculate()'s output; pot: the formula's total. The counts take changes that show as $1 or more, the
// dollar totals every change
export function summarize({ rows, holdHarmless, ratio }, pot) {
  // money shifted = what every district gaining money gains
  const gain = rows.reduce((t, x) => t + Math.max(0, x.change), 0);
  const { up, down } = moves(rows);
  return { gain, share: gain / pot, loss: holdHarmless, up, down, none: rows.length - up - down, ratio };
}

// The special education cap box: a percent of ADMr, or "none"
export const capValue = (cap) => (cap === Infinity ? "none" : String(Math.round(cap * 100)));
export const readCap = (value) => (value === "none" ? Infinity : Number(value) / 100);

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
    perWeighted: BASE_TARGET * (ratio - odeRatio),
    ext: outside / BASE_TARGET,
    odeTotal: ode,
    total: grant,
  };
}

// the table's rows after the filter and sort
export function shown(rows, { query, key, dir }) {
  const q = query.trim().toLowerCase();
  const last = (x) => (x.id === OUTSIDE_ID ? 1 : 0); // not a district, so it stays last
  return rows
    .filter((x) => !q || `${x.name} ${x.county}`.toLowerCase().includes(q))
    .sort(
      (a, b) =>
        last(a) - last(b) || dir * (typeof a[key] === "string" ? a[key].localeCompare(b[key]) : a[key] - b[key]),
    );
}

// numbers sort largest first on the first click; a second click on the same column flips it
export function nextSort({ key, dir }, clicked) {
  if (clicked === key) return { key, dir: -dir };
  return { key: clicked, dir: clicked === "name" || clicked === "county" ? 1 : -1 };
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

// A weight against current law's: the change, and the weighted students it adds statewide (students: the 2026-27
// count), both 0 at current law
export function weightChange(weight, law, students) {
  const delta = weight - law;
  if (Math.abs(delta) < 1e-9) return { delta: 0, added: 0 };
  return { delta, added: Math.abs(delta) * students };
}

// Each group's 2026-27 students statewide (keys: the groups), special education counted at the cap
export const studentCounts = (districts, keys, cap = LAW_CAP) =>
  Object.fromEntries(
    keys.map((k) => [k, sum(districts, (d) => (k === "sped" ? countedSped(d, "cur", cap) : d.counts.cur[k]))]),
  );

// The cap against current law's: special education students it adds to the 2026-27 count statewide
export const capAdded = (districts, cap) => sum(districts, (d) => countedSped(d, "cur", cap) - d.counts.cur.sped);

// Students a cap adds in 2026-27 if approved students count on top of it, not toward it (the cap paragraph)
export const onTopAdded = (districts, cap) =>
  sum(districts, ({ iep: { cur }, counts }) => {
    const sped = counts.cur.sped;
    const counted = spedCount(cur.child, cur.capped, cur.capped, cap) + sped - cur.capped;
    return Math.max(sped, Math.min(cur.child, counted)) - sped;
  });
// Two years of added students at the 2026-27 amount per weighted student, $4,500 times the funding ratio
export const capCost = (added, ratio) => added * BASE_TARGET * ratio * 2;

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
      const { up, down } = moves(g);
      const total = changeTotal(g);
      // the change as a share of the group's formula funding (state grant plus local revenue), in percent
      const funding = sum(g, (x) => x.odeTotal);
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

// "Who gains and loses" chart: each district with a grant, at its rise in weighted students (x) and its change as a
// share of its formula funding (y); a $0-grant district doesn't move until its grant starts, so it's left out
export function scatterPoints(rows, districts) {
  return rows
    .map((x, i) => ({ ...x, admr: districts[i].admr }))
    .filter((x) => x.ode > 0)
    .map((x) => ({ name: x.name, change: x.change, admr: x.admr, x: x.admw / x.ext - 1, y: x.change / x.odeTotal }));
}

// the chart's scale steps, as shares; a value snaps up to the next one
const STEPS = [0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2];
const snap = (v) => (v <= 0 ? 0 : (STEPS.find((s) => s >= v - 1e-12) ?? Math.ceil(v)));
// the value at fraction f of the way through the sorted list (0 for an empty one)
const share = (values, f) => [...values].sort((a, b) => a - b)[Math.floor(f * (values.length - 1))] ?? 0;

// "Who gains and loses" chart's layout, a beeswarm: each district with a grant sits along one axis at its change as
// a share of its formula funding, sized by resident students; dots that would overlap stack up and down.
// points: scatterPoints(); boxWidth: the box's width in px. calculator-view.js's swarmSvg() draws it.
export function swarmLayout(points, boxWidth) {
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
  // a light line at every 1% (5% or 10% once lines would sit closer than 4px), so a wider scale reads as wider
  const step = [0.01, 0.05, 0.1].find((v) => (v * (width - L - R)) / (2 * lim) >= 4) ?? 0.1;
  // highest and lowest, for the labels in the top corners
  const hi = placed.length ? placed.reduce((a, b) => (b.p.y > a.p.y ? b : a)) : undefined;
  const lo = placed.length ? placed.reduce((a, b) => (b.p.y < a.p.y ? b : a)) : undefined;
  return {
    width,
    narrow,
    L,
    R,
    T,
    lim,
    X,
    off,
    moved,
    placed,
    mid,
    base,
    H,
    step,
    hi,
    lo,
    outside: points.filter(off).length,
    ...moves(points),
  };
}

// The dot nearest a pointer, within near px or the dot's own radius, as small dots are hard to hit; dots: each
// circle's centre and radius in page px. Returns the dot's position in the list, or -1.
export function nearestDot(dots, x, y, near = 16) {
  let best = -1;
  let gap = near;
  for (const [i, c] of dots.entries()) {
    const d = Math.hypot(c.cx - x, c.cy - y);
    if (d < Math.max(gap, c.r)) [best, gap] = [i, d];
  }
  return best;
}
