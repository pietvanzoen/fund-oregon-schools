// pattern: functional core
// The formula calculator's text, HTML and table state (#358, #484): formats what calculator-results.js and
// ssf-formula.js return, and filters, sorts and picks the table's columns. Its only arithmetic is rounding and signs
// for display, and the formula view's change from ODE. calculator.js writes it to the page. Tested in
// test/calculator-core.test.js.

/** @typedef {import("./ssf-formula.js").Row} Row */
/** @typedef {import("./ssf-formula.js").District} District */
import {
  capAdded,
  changeTotal,
  direction,
  localCovers,
  OUTSIDE_ID,
  swarmLayout,
  weightChange,
} from "./calculator-results.js";
import { esc } from "./html.js";
import { countedSped, KEYS, LAW_CAP, localBeforeCap, POSTGRAD, sum, uncappedGrant } from "./ssf-formula.js";

const MARK = ' <a class="calc-fn" href="#calc-zero" aria-label="Why $0">*</a>';

export const usd = (v) => `$${Math.round(Math.abs(v)).toLocaleString("en-US")}`;
export const signed = (v) => (direction(v) === 0 ? "$0" : `${v > 0 ? "+" : "−"}${usd(v)}`);
// colour repeats the sign, never replaces it: blue for a gain, orange for a loss
export const tone = (v) => (direction(v) > 0 ? ' class="calc-up"' : direction(v) < 0 ? ' class="calc-down"' : "");
const toneClass = (v) => (v > 0 ? "calc-up" : v < 0 ? "calc-down" : "");

// a share as a signed percent: 0.0075 -> "+0.75%"
// (the sign comes from the rounded figure, so nothing shows "−0.00%")
const pctRounded = (v, digits) => Number((v * 100).toFixed(digits));
const pct = (v, digits) => {
  const r = pctRounded(v, digits);
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toFixed(digits)}%`;
};
// a percent cell's colour, from the figure as printed: "0.00%" stays uncoloured whatever the dollar change
const pctTone = (v, digits) => {
  const r = pctRounded(v, digits);
  return r > 0 ? ' class="calc-up"' : r < 0 ? ' class="calc-down"' : "";
};
// money shifted as a share of the formula's total: 0.0123 -> "1.23%"
export const shareText = (v) => `${(Math.abs(v) * 100).toFixed(2)}%`;

const capText = (cap) => (cap === Infinity ? "No cap" : `${Math.round(cap * 100)}%`);
// a weight to 2 decimals, or to the precision typed when that's finer (the calculation uses it all)
const weightText = (v) => (Math.abs(v * 100 - Math.round(v * 100)) < 1e-9 ? v.toFixed(2) : String(+v.toFixed(6)));

// Each weight's name
export const LABELS = {
  sped: "Special education",
  el: "English learners",
  poverty: "Poverty",
  pregnant_parenting: "Pregnant and parenting",
  small: "Small school corrections",
};

// The weights that differ from current law, as chips
export function weightChips(weights, law, cap = LAW_CAP) {
  const changed = Object.keys(law).filter((k) => Math.abs(weights[k] - law[k]) >= 1e-9);
  const chips = changed.map(
    (k) => `<span class="calc-chip">${LABELS[k]}: ${weightText(law[k])} → ${weightText(weights[k])}</span>`,
  );
  if (cap !== LAW_CAP)
    chips.push(`<span class="calc-chip">Special education cap: ${capText(LAW_CAP)} → ${capText(cap)}</span>`);
  return chips.join("") || "None: current law";
}

// the district table's sort when a column heading is clicked: numbers sort largest first on the first click; a second click on the same column flips it
export function nextSort({ key, dir }, clicked) {
  if (clicked === key) return { key, dir: -dir };
  return { key: clicked, dir: clicked === "name" || clicked === "county" ? 1 : -1 };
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

// The table's columns in either view: the state grant, or formula revenue (state grant plus local revenue), which is
// what the formula evens out
export const view = (rows, mode) =>
  mode === "formula"
    ? rows.map((x) => {
        const change = x.total - x.odeTotal;
        return { ...x, ode: x.odeTotal, grant: x.total, change, perWeighted: change / x.ext };
      })
    : rows;

export const countText = (k, word) => `${k || "No"} district${k > 1 ? "s get" : " gets"} ${word}`;

// pot: the formula's total
export const spoken = (s, pot) =>
  `Money shifted ${usd(s.gain)}, ${shareText(s.gain / pot)} of the total. Cost to hold every district harmless ${usd(s.loss)}. ${countText(s.up, "more")}, ${countText(s.down, "less").replace(/^No/, "no")}.`;

// under the table: what its changes add up to, the $0-grant districts' formula change less their new grants
// shortcut: assumes no district with a grant is clipped to $0; none is at the weights tried in formula-check.js
export function sumNote(rows, { zeroFormula, zeroGrants }) {
  const total = changeTotal(rows);
  const sums = `The changes add up to ${signed(total)}.`;
  if (direction(total) === 0) return sums;
  // some start to get a grant: what their local taxes cover moves by the formula change less the new grants
  if (direction(zeroGrants) !== 0) {
    const local = localCovers({ zeroFormula, zeroGrants });
    return `${sums} The districts with a $0 grant get ${usd(zeroFormula)} ${zeroFormula < 0 ? "less" : "more"} under the formula in all, and ${usd(zeroGrants)} in new state grants, so their own local taxes cover ${usd(local)} ${local < 0 ? "less" : "more"} and the formula's total stays the same.`;
  }
  return zeroFormula < 0
    ? `${sums} The districts with a $0 grant get ${usd(zeroFormula)} less under the formula, but a grant can't fall below $0, so the state's grants add up to ${usd(zeroFormula)} more and the formula's total stays the same.`
    : `${sums} The districts with a $0 grant get ${usd(zeroFormula)} more under the formula, and their own local taxes pay for it, so the formula's total stays the same.`;
}

// one row of the district table: a district links to its worked example; the outside row is plain, with its note
export function rowHtml(x) {
  const head =
    x.id === OUTSIDE_ID
      ? `<tr class="calc-outside"><th scope="row">${esc(x.name)}<span class="calc-hint">Held at the department's ${x.ext.toLocaleString("en-US", { maximumFractionDigits: 1 })} weighted students</span></th>`
      : `<tr><th scope="row"><a href="#one-district-step-by-step" data-ex="${esc(x.id)}">${esc(x.name)}</a>${x.ode <= 0 ? MARK : ""}</th>`;
  return `${head}<td>${esc(x.county)}</td><td>${usd(x.ode)}</td><td>${usd(x.grant)}</td><td${tone(x.change)}>${signed(x.change)}</td><td${tone(x.perWeighted)}>${signed(x.perWeighted)}</td></tr>`;
}

const n4 = (v) => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
// a signed count of weighted students: "+ 20.4000", "− 40.0000", and "0.0000" for none
const n4signed = (v) => (Math.round(Math.abs(v) * 1e4) === 0 ? n4(0) : `${v > 0 ? "+" : "−"} ${n4(v)}`);
export const cents = (v) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// The department's figure for a step and the page it prints it on, as the Department column shows it: the figure, then
// a link to the document's page (no link if the page's documents aren't given)
const DOC_NAMES = { est: "2026-27 estimates", cur: "2026-27 ADMw breakout", prior: "2025-26 ADMw breakout" };
/** @param {District} d @param {Record<string, string> | undefined} docs @param {"est" | "cur" | "prior"} doc @param {string} figure */
const printed = (d, docs, doc, figure) => {
  if (!docs || !d.pages) return figure;
  const page = d.pages[doc];
  return `${figure}<a class="calc-src" href="${esc(docs[doc])}#page=${page}" aria-label="p.${page}, ${DOC_NAMES[doc]}">p.${page}</a>`;
};
const n2 = (v) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// The year whose ADMw is larger, which extended ADMw takes ("equal": the same either way)
/** @param {{cur: number, prior: number}} admw @returns {"cur" | "prior" | "equal"} */
export const largerYear = (admw) => (admw.cur > admw.prior ? "cur" : admw.prior > admw.cur ? "prior" : "equal");
const YEAR_LABEL = { cur: "2026-27", prior: "2025-26", equal: "equal" };
export const yearLabel = (/** @type {{cur: number, prior: number}} */ admw) => YEAR_LABEL[largerYear(admw)];

// The Extended ADMw step's note: which year's ADMw it takes, at current law and at your weights
/** @param {{cur: number, prior: number}} law @param {{cur: number, prior: number}} mine */
export function extYearNote(law, mine) {
  const [a, b] = [yearLabel(law), yearLabel(mine)];
  if (a === b) return a === "equal" ? "The two years' ADMw are equal" : `The larger year's ADMw: ${a}`;
  if (a === "equal") return `The two years' ADMw are equal at current law; the larger at your weights: ${b}`;
  if (b === "equal") return `The larger year's ADMw at current law: ${a}; the two years are equal at your weights`;
  return `The larger year's ADMw: ${a} at current law, ${b} at your weights`;
}

// "The math"'s live worked example: one district (d, from the page's model), its calculate() row at your weights (x,
// at ratio) and at current law (law, at lawRatio), side by side, and the department's printed figure (docs: the
// source documents' addresses; deptRatio: the department's printed funding ratio, current law's when not given). Each step names its column in the calculation's CSV (calculator-csv.js).
/** @param {District} d @param {Row} x @param {number} ratio @param {Row} law @param {number} lawRatio @param {Record<string, string>} [docs] @param {number} [deptRatio] */
export function workedExample(d, x, ratio, law, lawRatio, docs, deptRatio = lawRatio) {
  const local = localBeforeCap(d);
  const dept = (/** @type {"est" | "cur" | "prior"} */ doc, /** @type {string} */ figure) =>
    printed(d, docs, doc, figure);
  const year = { cur: "2026-27", prior: "2025-26" };
  /** @type {("cur" | "prior")[]} */
  const years = ["cur", "prior"];
  const grant = {
    name: "grant",
    label: "State School Fund grant",
    law: usd(law.grant),
    value: usd(x.grant),
    dept: dept("est", cents(d.ssf)),
    total: true,
  };
  if (uncappedGrant(d, x.gpg) < 0) {
    grant.note = "The grant is never less than $0.";
    grant.name = "grant_before_floor, then grant";
  }
  const less = {
    name: "local_before_cap",
    label: "Less its local revenue",
    law: `− ${usd(local)}`,
    value: `− ${usd(local)}`,
    dept: dept("est", `− ${cents(d.local)}`),
  };
  if ((d.adj ?? 0) < 0) {
    less.label = "Less its local revenue, before the department's cap";
    less.note = '<a href="#calc-zero">See the note under the table</a>.';
  }
  return [
    ...years.map((y) => ({
      name: `sped_counted_${y}`,
      label: `Special education students counted, ${year[y]}`,
      note: "The department's count, or more where a higher cap counts more",
      law: n2(law.spedCounted[y]),
      value: n2(x.spedCounted[y]),
      dept: dept(y, n2(d.counts[y].sped)),
    })),
    ...years.map((y) => ({
      name: `added_${y}`,
      label: `Weighted students added, ${year[y]}`,
      note: "Each group's students times its change in weight",
      law: n4signed(law.added[y]),
      value: n4signed(x.added[y]),
      dept: "",
    })),
    ...years.map((y) => ({
      name: `admw_${y}_new`,
      label: `ADMw, ${year[y]}`,
      note:
        y === "prior"
          ? "The data file adds the department's rounded blocks, so it can be 0.01 off the printed total."
          : undefined,
      law: n4(law.admwNew[y]),
      value: n4(x.admwNew[y]),
      dept: dept(y, n2(d[y])),
    })),
    {
      name: "ext_new",
      label: "Extended ADMw",
      note: extYearNote(law.admwNew, x.admwNew),
      law: n4(law.admw),
      value: n4(x.admw),
      dept: dept("est", n4(d.ext)),
      total: true,
    },
    {
      name: "target",
      label: "Times its amount per ADMw",
      note: "$4,500, adjusted for teacher experience",
      law: `× ${cents(d.target)}`,
      value: `× ${cents(d.target)}`,
      dept: dept("est", `× ${cents(d.target)}`),
    },
    {
      name: "ratio",
      label: "Times the funding ratio",
      law: `× ${lawRatio.toFixed(9)}`,
      value: `× ${ratio.toFixed(9)}`,
      dept: dept("est", `× ${deptRatio.toFixed(9)}`),
    },
    {
      name: "gpg",
      label: "General Purpose Grant",
      law: usd(law.gpg),
      value: usd(x.gpg),
      dept: dept("est", cents(d.gpg)),
      total: true,
    },
    {
      name: "transportation",
      label: "Plus its transportation grant",
      law: `+ ${usd(d.trans)}`,
      value: `+ ${usd(d.trans)}`,
      dept: dept("est", `+ ${cents(d.trans)}`),
    },
    less,
    grant,
    { name: "change", label: "Change", law: "", value: signed(x.change), dept: "", tone: tone(x.change), total: true },
  ];
}

// the roles keep the table's meaning where the phone layout stops it displaying as one (site.css)
export const exampleHtml = (steps) =>
  steps
    .map(
      (x) =>
        `<tr role="row"${x.total ? ' class="calc-total"' : ""}><th scope="row" role="rowheader">${esc(x.label)}${x.name ? `<span class="calc-hint"><code>${esc(x.name)}</code></span>` : ""}${x.note ? `<span class="calc-hint">${x.note}</span>` : ""}</th><td role="cell">${x.law}</td><td role="cell"${x.tone || ""}>${x.value}</td><td role="cell" class="calc-dept">${x.dept ?? ""}</td></tr>`,
    )
    .join("");

// A weight against current law's, and the weighted students the change adds statewide (students: the 2026-27 count)
export function weightNote(weight, law, students) {
  const { delta, added } = weightChange(weight, law, students);
  if (delta === 0) return { text: "", tone: "" };
  const sign = delta > 0 ? "+" : "−";
  return {
    text: `${sign}${weightText(Math.abs(delta))} from current law, ${delta > 0 ? "adds" : "removes"} about ${Math.round(added).toLocaleString("en-US")} weighted students ${delta > 0 ? "to" : "from"} the 2026-27 count`,
    tone: toneClass(delta),
  };
}

// A district's ADMw in one year from its counts: resident students, plus each group's students (special education at
// the cap) times its weight, less post-graduate scholars at POSTGRAD. Within 0.02 of the step table's ADMw.
/** @param {District} d @param {"cur" | "prior"} y @param {Record<string, number>} weights @param {number} cap */
export const admwFromCounts = (d, y, weights, cap) =>
  d.admr[y] +
  sum(KEYS, (k) => (k === "sped" ? countedSped(d, y, cap) : d.counts[y][k]) * weights[k]) +
  POSTGRAD * d.postgrad[y];

// One district's students with extra weight, both years, and the weights in use: resident students, each group, then
// the ADMw they add up to
/** @type {(d: District, weights: Record<string, number>, cap?: number) => string} */
export const studentsHtml = (d, weights, cap = LAW_CAP) => {
  const line = (label, cur, prior, weight, total = false) =>
    `<tr${total ? ' class="calc-total"' : ""}><th scope="row">${label}</th><td>${n2(cur)}</td><td>${n2(prior)}</td><td>${weight}</td></tr>`;
  const groups = Object.entries(LABELS).map(([k, label]) => {
    const [cur, prior] =
      k === "sped" ? [countedSped(d, "cur", cap), countedSped(d, "prior", cap)] : [d.counts.cur[k], d.counts.prior[k]];
    const row = line(`${label}${k === "small" ? ", in ADMw" : ""}`, cur, prior, weightText(weights[k]));
    if (k !== "sped" || !d.iep) return row;
    return `${row}${line("Special education, before the cap", d.iep.cur.child, d.iep.prior.child, "")}`;
  });
  const postgrad = d.postgrad.cur || d.postgrad.prior;
  return [
    line("Resident students (ADMr)", d.admr.cur, d.admr.prior, "1.00"),
    ...groups,
    ...(postgrad
      ? [line("Post-graduate scholars", d.postgrad.cur, d.postgrad.prior, weightText(POSTGRAD).replace("-", "−"))]
      : []),
    line(
      "ADMw: each count × its weight",
      admwFromCounts(d, "cur", weights, cap),
      admwFromCounts(d, "prior", weights, cap),
      "",
      true,
    ),
  ].join("");
};

// The cap against current law's: special education students it adds to the 2026-27 count statewide
/** @param {District[]} districts @param {number} cap */
export function capNote(districts, cap) {
  const added = capAdded(districts, cap);
  if (Math.round(added) === 0) return { text: "", tone: "", added };
  return {
    text: `Counts ${Math.round(added).toLocaleString("en-US")} more students in special education in 2026-27`,
    tone: "calc-up",
    added,
  };
}

export const groupHtml = (list) =>
  list
    .map(
      (x) =>
        `<tr><th scope="row">${esc(x.name)}</th><td>${x.n}</td><td>${x.up}</td><td>${x.down}</td><td>${x.none}</td><td${tone(x.total)}>${signed(x.total)}</td><td${pctTone(x.pct / 100, 2)}>${pct(x.pct / 100, 2)}</td></tr>`,
    )
    .join("");

// the chart's hover and tap note for one dot
export const tipHtml = (p) =>
  `<strong>${esc(p.name)}</strong><span>${signed(p.change)}, ${pct(p.y, 1)} of funding</span><span>Weighted students ${pct(p.x, 1)}</span>`;

// "Who gains and loses" chart: draws swarmLayout()'s dots, scale and labels as SVG
// points: scatterPoints(); boxWidth: the box's width in px
export function swarmSvg(points, boxWidth) {
  const { width, narrow, L, R, T, lim, X, off, moved, placed, mid, base, H, step, hi, lo, outside, up, down } =
    swarmLayout(points, boxWidth);
  const fill = (p) => (direction(p.change) > 0 ? "var(--blue)" : direction(p.change) < 0 ? "#b35900" : "var(--muted)");
  const short = (name) => esc(name.replace(/ (SD|School District).*$/, ""));
  const line = (xa, ya, xb, yb, cls) =>
    `<line x1="${xa.toFixed(1)}" y1="${ya.toFixed(1)}" x2="${xb.toFixed(1)}" y2="${yb.toFixed(1)}" class="${cls}"/>`;
  const text = (x, y, s, anchor = "middle", cls = "") =>
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}"${cls ? ` class="${cls}"` : ""}>${s}</text>`;
  let g = text(4, 12, "Change, % of funding", "start");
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
    g += text(width - R, 30, `${short(hi.p.name)} ${pct(hi.p.y, 1)}`, "end", "lab");
    g += text(L, 30, `${short(lo.p.name)} ${pct(lo.p.y, 1)}`, "start", "lab");
    const big = placed[0];
    if (!narrow) g += text(big.cx, mid + big.cy + big.r + 13, short(big.p.name), "middle", "lab");
  }
  const label = `One dot per district with a grant, placed by its change as a share of its funding: ${up} get more and ${down} get less.`;
  return `<svg class="calc-scatter" viewBox="0 0 ${width} ${H}" role="img" aria-label="${esc(label)}">${g}</svg>`;
}
