// pattern: functional core
// The formula calculator's text, HTML and table state (#358, #484): formats what calculator-results.js and
// ssf-formula.js return, and filters, sorts and picks the table's columns. Its only arithmetic is rounding and signs
// for display, and the formula view's change from ODE. calculator.js writes it to the page. Tested in
// test/calculator-core.test.js.

/** @typedef {import("./ssf-formula.js").Row} Row */
/** @typedef {import("./ssf-formula.js").District} District */
import {
  buildSwarmLayout,
  computeCapAdded,
  computeChangeTotal,
  computeLocalCovers,
  computeWeightChange,
  getDirection,
  OUTSIDE_ID,
} from "./calculator-results.js";
import { escapeHtml } from "./html.js";
import {
  computeLocalBeforeCap,
  computeSum,
  computeUncappedGrant,
  countDistrictSped,
  KEYS,
  LAW_CAP,
  POSTGRAD,
} from "./ssf-formula.js";

const MARK = ' <a class="calc-fn" href="#calc-zero" aria-label="Why $0">*</a>';

export function formatUsd(v) {
  return `$${Math.round(Math.abs(v)).toLocaleString("en-US")}`;
}
export function formatSignedUsd(v) {
  return getDirection(v) === 0 ? "$0" : `${v > 0 ? "+" : "−"}${formatUsd(v)}`;
}
// colour repeats the sign, never replaces it: blue for a gain, orange for a loss
export function renderToneAttr(v) {
  return getDirection(v) > 0 ? ' class="calc-up"' : getDirection(v) < 0 ? ' class="calc-down"' : "";
}
function getToneClass(v) {
  return v > 0 ? "calc-up" : v < 0 ? "calc-down" : "";
}

// a share as a signed percent: 0.0075 -> "+0.75%"
// (the sign comes from the rounded figure, so nothing shows "−0.00%")
function toRoundedPct(v, digits) {
  return Number((v * 100).toFixed(digits));
}
function formatPct(v, digits) {
  const r = toRoundedPct(v, digits);
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toFixed(digits)}%`;
}
// a percent cell's colour, from the figure as printed: "0.00%" stays uncoloured whatever the dollar change
function renderPctToneAttr(v, digits) {
  const r = toRoundedPct(v, digits);
  return r > 0 ? ' class="calc-up"' : r < 0 ? ' class="calc-down"' : "";
}
// money shifted as a share of the formula's total: 0.0123 -> "1.23%"
export function formatShare(v) {
  return `${(Math.abs(v) * 100).toFixed(2)}%`;
}

function formatCap(cap) {
  return cap === Infinity ? "No cap" : `${Math.round(cap * 100)}%`;
}
// a weight to 2 decimals, or to the precision typed when that's finer (the calculation uses it all)
function formatWeight(v) {
  return Math.abs(v * 100 - Math.round(v * 100)) < 1e-9 ? v.toFixed(2) : String(+v.toFixed(6));
}

// Each weight's name
export const LABELS = {
  sped: "Special education",
  el: "English learners",
  poverty: "Poverty",
  foster_nd: "Foster care and neglected and delinquent",
  pregnant_parenting: "Pregnant and parenting",
  small: "Small school corrections",
};

// The weights that differ from current law, as chips
export function buildWeightChips(weights, law, cap = LAW_CAP) {
  const changed = Object.keys(law).filter((k) => Math.abs(weights[k] - law[k]) >= 1e-9);
  const chips = changed.map(
    (k) => `<span class="calc-chip">${LABELS[k]}: ${formatWeight(law[k])} → ${formatWeight(weights[k])}</span>`,
  );
  if (cap !== LAW_CAP)
    chips.push(`<span class="calc-chip">Special education cap: ${formatCap(LAW_CAP)} → ${formatCap(cap)}</span>`);
  return chips.join("") || "None: current law";
}

// the district table's sort when a column heading is clicked: numbers sort largest first on the first click; a second click on the same column flips it
export function getNextSort({ key, dir }, clicked) {
  if (clicked === key) return { key, dir: -dir };
  return { key: clicked, dir: clicked === "name" || clicked === "county" ? 1 : -1 };
}

// the table's rows after the filter and sort
export function filterVisibleRows(rows, { query, key, dir }) {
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
export function toModeRows(rows, mode) {
  return mode === "formula"
    ? rows.map((x) => {
        const change = x.total - x.odeTotal;
        return { ...x, ode: x.odeTotal, grant: x.total, change, perWeighted: change / x.ext };
      })
    : rows;
}

export function countText(k, word) {
  return `${k || "No"} district${k > 1 ? "s get" : " gets"} ${word}`;
}

// pot: the formula's total
export function formatSpokenSummary(s, pot) {
  return `Money shifted ${formatUsd(s.gain)}, ${formatShare(s.gain / pot)} of the total. Cost to hold every district harmless ${formatUsd(s.loss)}. ${countText(s.up, "more")}, ${countText(s.down, "less").replace(/^No/, "no")}.`;
}

// under the table: what its changes add up to, the $0-grant districts' formula change less their new grants
// shortcut: assumes no district with a grant is clipped to $0; none is at the weights tried in formula-check.js
export function formatSumNote(rows, { zeroFormula, zeroGrants }) {
  const total = computeChangeTotal(rows);
  const sums = `The changes add up to ${formatSignedUsd(total)}.`;
  if (getDirection(total) === 0) return sums;
  // some start to get a grant: what their local taxes cover moves by the formula change less the new grants
  if (getDirection(zeroGrants) !== 0) {
    const local = computeLocalCovers({ zeroFormula, zeroGrants });
    return `${sums} The districts with a $0 grant get ${formatUsd(zeroFormula)} ${zeroFormula < 0 ? "less" : "more"} under the formula in all, and ${formatUsd(zeroGrants)} in new state grants, so their own local taxes cover ${formatUsd(local)} ${local < 0 ? "less" : "more"} and the formula's total stays the same.`;
  }
  return zeroFormula < 0
    ? `${sums} The districts with a $0 grant get ${formatUsd(zeroFormula)} less under the formula, but a grant can't fall below $0, so the state's grants add up to ${formatUsd(zeroFormula)} more and the formula's total stays the same.`
    : `${sums} The districts with a $0 grant get ${formatUsd(zeroFormula)} more under the formula, and their own local taxes pay for it, so the formula's total stays the same.`;
}

// one row of the district table: a district links to its worked example; the outside row is plain, with its note
export function renderRow(x) {
  const head =
    x.id === OUTSIDE_ID
      ? `<tr class="calc-outside"><th scope="row">${escapeHtml(x.name)}<span class="calc-hint">Held at the department's ${x.ext.toLocaleString("en-US", { maximumFractionDigits: 1 })} weighted students</span></th>`
      : `<tr><th scope="row"><a href="#one-district-step-by-step" data-ex="${escapeHtml(x.id)}">${escapeHtml(x.name)}</a>${x.ode <= 0 ? MARK : ""}</th>`;
  return `${head}<td>${escapeHtml(x.county)}</td><td>${formatUsd(x.ode)}</td><td>${formatUsd(x.grant)}</td><td${renderToneAttr(x.change)}>${formatSignedUsd(x.change)}</td><td${renderToneAttr(x.perWeighted)}>${formatSignedUsd(x.perWeighted)}</td></tr>`;
}

function formatFourPlaces(v) {
  return Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}
// a signed count of weighted students: "+ 20.4000", "− 40.0000", and "0.0000" for none
function formatSignedFourPlaces(v) {
  return Math.round(Math.abs(v) * 1e4) === 0 ? formatFourPlaces(0) : `${v > 0 ? "+" : "−"} ${formatFourPlaces(v)}`;
}
export function formatCents(v) {
  return `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// The department's figure for a step and the page it prints it on, as the Department column shows it: the figure, then
// a link to the document's page (no link if the page's documents aren't given)
const DOC_NAMES = { est: "2026-27 estimates", cur: "2026-27 ADMw breakout", prior: "2025-26 ADMw breakout" };
/** @param {District} d @param {Record<string, string> | undefined} docs @param {"est" | "cur" | "prior"} doc @param {string} figure */
function formatPrinted(d, docs, doc, figure) {
  if (!docs || !d.pages) return figure;
  const page = d.pages[doc];
  return `${figure}<a class="calc-src" href="${escapeHtml(docs[doc])}#page=${page}" aria-label="p.${page}, ${DOC_NAMES[doc]}">p.${page}</a>`;
}
function formatTwoPlaces(v) {
  return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// The year whose ADMw is larger, which extended ADMw takes ("equal": the same either way)
/** @param {{cur: number, prior: number}} admw @returns {"cur" | "prior" | "equal"} */
export function getLargerYear(admw) {
  return admw.cur > admw.prior ? "cur" : admw.prior > admw.cur ? "prior" : "equal";
}
const YEAR_LABEL = { cur: "2026-27", prior: "2025-26", equal: "equal" };
export function getYearLabel(/** @type {{cur: number, prior: number}} */ admw) {
  return YEAR_LABEL[getLargerYear(admw)];
}

// The Extended ADMw step's note: which year's ADMw it takes, at current law and at your weights
/** @param {{cur: number, prior: number}} law @param {{cur: number, prior: number}} mine */
export function formatExtYearNote(law, mine) {
  const [a, b] = [getYearLabel(law), getYearLabel(mine)];
  if (a === b) return a === "equal" ? "The two years' ADMw are equal" : `The larger year's ADMw: ${a}`;
  if (a === "equal") return `The two years' ADMw are equal at current law; the larger at your weights: ${b}`;
  if (b === "equal") return `The larger year's ADMw at current law: ${a}; the two years are equal at your weights`;
  return `The larger year's ADMw: ${a} at current law, ${b} at your weights`;
}

// "The math"'s live worked example: one district (d, from the page's model), its computeResults() row at your weights (x,
// at ratio) and at current law (law, at lawRatio), side by side, and the department's printed figure (docs: the
// source documents' addresses; deptRatio: the department's printed funding ratio, current law's when not given). Each step names its column in the calculation's CSV (calculator-csv.js).
/** @param {District} d @param {Row} x @param {number} ratio @param {Row} law @param {number} lawRatio @param {Record<string, string>} [docs] @param {number} [deptRatio] */
export function buildWorkedExample(d, x, ratio, law, lawRatio, docs, deptRatio = lawRatio) {
  const local = computeLocalBeforeCap(d);
  const dept = (/** @type {"est" | "cur" | "prior"} */ doc, /** @type {string} */ figure) =>
    formatPrinted(d, docs, doc, figure);
  const year = { cur: "2026-27", prior: "2025-26" };
  /** @type {("cur" | "prior")[]} */
  const years = ["cur", "prior"];
  const grant = {
    name: "grant",
    label: "State School Fund grant",
    law: formatUsd(law.grant),
    value: formatUsd(x.grant),
    dept: dept("est", formatCents(d.ssf)),
    total: true,
  };
  if (computeUncappedGrant(d, x.gpg) < 0) {
    grant.note = "The grant is never less than $0.";
    grant.name = "grant_before_floor, then grant";
  }
  const less = {
    name: "local_before_cap",
    label: "Less its local revenue",
    law: `− ${formatUsd(local)}`,
    value: `− ${formatUsd(local)}`,
    dept: dept("est", `− ${formatCents(d.local)}`),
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
      law: formatTwoPlaces(law.spedCounted[y]),
      value: formatTwoPlaces(x.spedCounted[y]),
      dept: dept(y, formatTwoPlaces(d.counts[y].sped)),
    })),
    ...years.map((y) => ({
      name: `added_${y}`,
      label: `Weighted students added, ${year[y]}`,
      note: "Each group's students times its change in weight",
      law: formatSignedFourPlaces(law.added[y]),
      value: formatSignedFourPlaces(x.added[y]),
      dept: "",
    })),
    ...years.map((y) => ({
      name: `admw_${y}_new`,
      label: `ADMw, ${year[y]}`,
      note:
        y === "prior"
          ? "The data file adds the department's rounded blocks, so it can be 0.01 off the printed total."
          : undefined,
      law: formatFourPlaces(law.admwNew[y]),
      value: formatFourPlaces(x.admwNew[y]),
      dept: dept(y, formatTwoPlaces(d[y])),
    })),
    {
      name: "ext_new",
      label: "Extended ADMw",
      note: formatExtYearNote(law.admwNew, x.admwNew),
      law: formatFourPlaces(law.admw),
      value: formatFourPlaces(x.admw),
      dept: dept("est", formatFourPlaces(d.ext)),
      total: true,
    },
    {
      name: "target",
      label: "Times its amount per ADMw",
      note: "$4,500, adjusted for teacher experience",
      law: `× ${formatCents(d.target)}`,
      value: `× ${formatCents(d.target)}`,
      dept: dept("est", `× ${formatCents(d.target)}`),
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
      law: formatUsd(law.gpg),
      value: formatUsd(x.gpg),
      dept: dept("est", formatCents(d.gpg)),
      total: true,
    },
    {
      name: "transportation",
      label: "Plus its transportation grant",
      law: `+ ${formatUsd(d.trans)}`,
      value: `+ ${formatUsd(d.trans)}`,
      dept: dept("est", `+ ${formatCents(d.trans)}`),
    },
    less,
    grant,
    {
      name: "change",
      label: "Change",
      law: "",
      value: formatSignedUsd(x.change),
      dept: "",
      tone: renderToneAttr(x.change),
      total: true,
    },
  ];
}

// the roles keep the table's meaning where the phone layout stops it displaying as one (site.css)
export function renderExample(steps) {
  return steps
    .map(
      (x) =>
        `<tr role="row"${x.total ? ' class="calc-total"' : ""}><th scope="row" role="rowheader">${escapeHtml(x.label)}${x.name ? `<span class="calc-hint"><code>${escapeHtml(x.name)}</code></span>` : ""}${x.note ? `<span class="calc-hint">${x.note}</span>` : ""}</th><td role="cell">${x.law}</td><td role="cell"${x.tone || ""}>${x.value}</td><td role="cell" class="calc-dept">${x.dept ?? ""}</td></tr>`,
    )
    .join("");
}

// A weight against current law's, and the weighted students the change adds statewide (students: the 2026-27 count)
export function formatWeightNote(weight, law, students) {
  const { delta, added } = computeWeightChange(weight, law, students);
  if (delta === 0) return { text: "", tone: "" };
  const sign = delta > 0 ? "+" : "−";
  return {
    text: `${sign}${formatWeight(Math.abs(delta))} from current law, ${delta > 0 ? "adds" : "removes"} about ${Math.round(added).toLocaleString("en-US")} weighted students ${delta > 0 ? "to" : "from"} the 2026-27 count`,
    tone: getToneClass(delta),
  };
}

// A district's ADMw in one year from its counts: resident students, plus each group's students (special education at
// the cap) times its weight, less post-graduate scholars at POSTGRAD. Within 0.02 of the step table's ADMw.
/** @param {District} d @param {"cur" | "prior"} y @param {Record<string, number>} weights @param {number} cap */
export function computeAdmwFromCounts(d, y, weights, cap) {
  return (
    d.admr[y] +
    computeSum(KEYS, (k) => (k === "sped" ? countDistrictSped(d, y, cap) : d.counts[y][k]) * weights[k]) +
    POSTGRAD * d.postgrad[y]
  );
}

// One district's students with extra weight, both years, and the weights in use: resident students, each group, then
// the ADMw they add up to
/** @type {(d: District, weights: Record<string, number>, cap?: number) => string} */
export function renderStudents(d, weights, cap = LAW_CAP) {
  const line = (label, cur, prior, weight, total = false) =>
    `<tr${total ? ' class="calc-total"' : ""}><th scope="row">${label}</th><td>${formatTwoPlaces(cur)}</td><td>${formatTwoPlaces(prior)}</td><td>${weight}</td></tr>`;
  const groups = Object.entries(LABELS).map(([k, label]) => {
    const [cur, prior] =
      k === "sped"
        ? [countDistrictSped(d, "cur", cap), countDistrictSped(d, "prior", cap)]
        : [d.counts.cur[k], d.counts.prior[k]];
    const row = line(`${label}${k === "small" ? ", in ADMw" : ""}`, cur, prior, formatWeight(weights[k]));
    if (k !== "sped" || !d.iep) return row;
    return `${row}${line("Special education, before the cap", d.iep.cur.child, d.iep.prior.child, "")}`;
  });
  const postgrad = d.postgrad.cur || d.postgrad.prior;
  return [
    line("Resident students (ADMr)", d.admr.cur, d.admr.prior, "1.00"),
    ...groups,
    ...(postgrad
      ? [line("Post-graduate scholars", d.postgrad.cur, d.postgrad.prior, formatWeight(POSTGRAD).replace("-", "−"))]
      : []),
    line(
      "ADMw: each count × its weight",
      computeAdmwFromCounts(d, "cur", weights, cap),
      computeAdmwFromCounts(d, "prior", weights, cap),
      "",
      true,
    ),
  ].join("");
}

// The cap against current law's: special education students it adds to the 2026-27 count statewide
/** @param {District[]} districts @param {number} cap */
export function formatCapNote(districts, cap) {
  const added = computeCapAdded(districts, cap);
  if (Math.round(added) === 0) return { text: "", tone: "", added };
  return {
    text: `Counts ${Math.round(added).toLocaleString("en-US")} more students in special education in 2026-27`,
    tone: "calc-up",
    added,
  };
}

export function renderGroups(list) {
  return list
    .map(
      (x) =>
        `<tr><th scope="row">${escapeHtml(x.name)}</th><td>${x.n}</td><td>${x.up}</td><td>${x.down}</td><td>${x.none}</td><td${renderToneAttr(x.total)}>${formatSignedUsd(x.total)}</td><td${renderPctToneAttr(x.pct / 100, 2)}>${formatPct(x.pct / 100, 2)}</td></tr>`,
    )
    .join("");
}

// the chart's hover and tap note for one dot
export function renderTip(p) {
  return `<strong>${escapeHtml(p.name)}</strong><span>${formatSignedUsd(p.change)}, ${formatPct(p.y, 1)} of funding</span><span>Weighted students ${formatPct(p.x, 1)}</span>`;
}

// "Who gains and loses" chart: draws buildSwarmLayout()'s dots, scale and labels as SVG
// points: buildScatterPoints(); boxWidth: the box's width in px
export function renderSwarm(points, boxWidth) {
  const { width, narrow, L, R, T, lim, X, off, moved, placed, mid, base, H, step, hi, lo, outside, up, down } =
    buildSwarmLayout(points, boxWidth);
  const fill = (p) =>
    getDirection(p.change) > 0 ? "var(--blue)" : getDirection(p.change) < 0 ? "#b35900" : "var(--muted)";
  const short = (name) => escapeHtml(name.replace(/ (SD|School District).*$/, ""));
  const line = (xa, ya, xb, yb, cls) =>
    `<line x1="${xa.toFixed(1)}" y1="${ya.toFixed(1)}" x2="${xb.toFixed(1)}" y2="${yb.toFixed(1)}" class="${cls}"/>`;
  const text = (x, y, s, anchor = "middle", cls = "") =>
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}"${cls ? ` class="${cls}"` : ""}>${s}</text>`;
  let g = text(4, 12, "Change, % of funding", "start");
  for (let k = Math.ceil(-lim / step - 1e-9); k * step <= lim + 1e-9; k++)
    g += line(X(k * step), T - 8, X(k * step), base, "minor");
  for (const v of narrow ? [-lim, 0, lim] : [-lim, -lim / 2, 0, lim / 2, lim]) {
    g += line(X(v), T - 8, X(v), base, v ? "grid" : "zero");
    g += text(X(v), base + 16, formatPct(v, 1), v === -lim ? "start" : v === lim ? "end" : "middle");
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
    g += text(width - R, 30, `${short(hi.p.name)} ${formatPct(hi.p.y, 1)}`, "end", "lab");
    g += text(L, 30, `${short(lo.p.name)} ${formatPct(lo.p.y, 1)}`, "start", "lab");
    const big = placed[0];
    if (!narrow) g += text(big.cx, mid + big.cy + big.r + 13, short(big.p.name), "middle", "lab");
  }
  const label = `One dot per district with a grant, placed by its change as a share of its funding: ${up} get more and ${down} get less.`;
  return `<svg class="calc-scatter" viewBox="0 0 ${width} ${H}" role="img" aria-label="${escapeHtml(label)}">${g}</svg>`;
}

// computeWeightEffects()'s rows as table rows: weight, weighted students added, money moved, share moved, districts more and less
export function renderWeightEffects(effects) {
  return effects
    .map(
      (x) =>
        `<tr><th scope="row">${LABELS[x.key]}</th><td>${Math.round(x.students).toLocaleString("en-US")}</td><td>${formatUsd(x.moved)}</td><td>${x.share === null ? "–" : `${Math.round(x.share * 100)}%`}</td><td>${x.up}</td><td>${x.down}</td></tr>`,
    )
    .join("");
}
// the table around those rows, on the calculator and its method page; id: the tbody's, for the page to rewrite
export function renderWeightEffectsTable(effects, id) {
  return `<section class="scroll" tabindex="0" aria-labelledby="${id}-cap"><table class="calc-groups"><caption id="${id}-cap" class="vh">Each weight raised by 0.1: weighted students added, money moved and share moved</caption><thead><tr><th scope="col">Weight raised by 0.1</th><th scope="col">Weighted students added</th><th scope="col">Money moved</th><th scope="col">Share moved</th><th scope="col">Get more</th><th scope="col">Get less</th></tr></thead><tbody id="${id}">${renderWeightEffects(effects)}</tbody></table></section>`;
}
