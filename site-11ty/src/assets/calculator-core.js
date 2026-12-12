// The formula calculator's functional core (#358): turns inputs and ssf-formula.js results into what the page shows.
// No DOM here; calculator.js reads the page, calls these and writes the results. Tested in test/calculator-core.test.js.

const MARK = ' <a class="calc-fn" href="#calc-zero" aria-label="Why $0">*</a>';

export const usd = (v) => `$${Math.round(Math.abs(v)).toLocaleString("en-US")}`;
export const signed = (v) => (Math.round(v) === 0 ? "$0" : `${v > 0 ? "+" : "−"}${usd(v)}`);
// colour repeats the sign, never replaces it: blue for a gain, orange for a loss
export const tone = (v) => (v >= 1 ? ' class="calc-up"' : v <= -1 ? ' class="calc-down"' : "");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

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
// outside, zero: what students outside the district pages and $0-grant districts gave up; other: the rest of the gap
export function summarize({ rows, holdHarmless, ratio, outsideTaken = 0, zeroTaken = 0 }) {
  // increased funding = what every district gaining money gains
  const gain = rows.reduce((t, x) => t + Math.max(0, x.change), 0);
  return {
    gain,
    loss: holdHarmless,
    up: rows.filter((x) => x.change >= 1).length,
    down: rows.filter((x) => x.change <= -1).length,
    ratio,
    outside: outsideTaken,
    zero: zeroTaken,
    other: gain - holdHarmless - outsideTaken - zeroTaken,
  };
}

// the dollars usd() shows, with the sign kept
const shownUsd = (v) => Math.sign(v) * Math.round(Math.abs(v));

// Where the gap between the two totals goes: each group outside the table gains or loses what the districts don't,
// in the dollars the page shows, so the lines always add up to the difference (a Rounding line takes up the rest,
// with any grant that stops at $0)
export function balance({ gain, loss, outside, zero }) {
  // difference = increased funding − reduced funding
  const difference = shownUsd(gain) - shownUsd(loss);
  const items = [
    { label: "Students funded outside the district pages", value: -shownUsd(outside) },
    { label: "Districts with a $0 grant, whose local taxes cover the change", value: -shownUsd(zero) },
  ];
  // the lines add up to −difference; rounding = what's left
  const rounding = -difference - items.reduce((t, x) => t + x.value, 0);
  if (rounding !== 0) items.push({ label: "Rounding", value: rounding });
  return { value: difference, items };
}

export const balanceHtml = (items) =>
  `<ul class="calc-balance">${items.map((x) => `<li>${esc(x.label)}: ${signed(x.value)}</li>`).join("")}</ul>`;

export const countText = (k, word) => `${k || "No"} district${k > 1 ? "s get" : " gets"} ${word}`;

export const spoken = (s) =>
  `Increased funding ${usd(s.gain)}, ${countText(s.up, "more")}. Reduced funding ${usd(s.loss)}, ${countText(s.down, "less")}. ${usd(s.ratio * 4500)} per weighted student.`;

// the table's rows after the filter and sort
export function shown(rows, { query, key, dir }) {
  const q = query.trim().toLowerCase();
  return rows
    .filter((x) => !q || `${x.name} ${x.county}`.toLowerCase().includes(q))
    .sort((a, b) => dir * (typeof a[key] === "string" ? a[key].localeCompare(b[key]) : a[key] - b[key]));
}

// numbers sort largest first on the first click; a second click on the same column flips it
export function nextSort({ key, dir }, clicked) {
  if (clicked === key) return { key, dir: -dir };
  return { key: clicked, dir: clicked === "name" || clicked === "county" ? 1 : -1 };
}

export const rowHtml = (x) =>
  `<tr><th scope="row"><a href="#one-district-step-by-step" data-ex="${esc(x.id)}">${esc(x.name)}</a>${x.ode <= 0 ? MARK : ""}</th><td>${esc(x.county)}</td><td>${usd(x.ode)}</td><td>${usd(x.grant)}</td><td${tone(x.change)}>${signed(x.change)}</td><td${tone(x.change)}>${signed(x.perWeighted)}</td></tr>`;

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

// The per-weighted-student dollars against current law's
export function perStudentNote(ratio, lawRatio) {
  const diff = Math.round(ratio * 4500) - Math.round(lawRatio * 4500);
  if (diff === 0) return { text: "Same as current law", tone: "" };
  return { text: `${signed(diff)} from current law (${usd(lawRatio * 4500)})`, tone: toneClass(diff) };
}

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

const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// rows: calculate()'s rows; groupOf: each row's group name; names: the groups in order (empty ones are left out)
export function groups(rows, groupOf, names) {
  return names
    .map((name) => {
      const g = rows.filter((_, i) => groupOf[i] === name);
      return {
        name,
        n: g.length,
        up: g.filter((x) => x.change >= 1).length,
        down: g.filter((x) => x.change <= -1).length,
        total: g.reduce((t, x) => t + x.change, 0),
        median: g.length ? median(g.map((x) => x.perWeighted)) : 0,
      };
    })
    .filter((x) => x.n);
}

export const groupHtml = (list) =>
  list
    .map(
      (x) =>
        `<tr><th scope="row">${esc(x.name)}</th><td>${x.n}</td><td>${x.up}</td><td>${x.down}</td><td${tone(x.total)}>${signed(x.total)}</td><td${tone(x.median)}>${signed(x.median)}</td></tr>`,
    )
    .join("");
