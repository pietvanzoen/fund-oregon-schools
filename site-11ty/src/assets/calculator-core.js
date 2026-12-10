// The formula calculator's functional core (#358): turns inputs and ssf-formula.js results into what the page shows.
// No DOM here; calculator.js reads the page, calls these and writes the results. Tested in test/calculator-core.test.js.

const MARK = ' <a class="calc-fn" href="#calc-zero" aria-label="Why $0">*</a>';

export const usd = (v) => `$${Math.round(Math.abs(v)).toLocaleString("en-US")}`;
export const signed = (v) => (Math.round(v) === 0 ? "$0" : `${v > 0 ? "+" : "−"}${usd(v)}`);
// colour repeats the sign, never replaces it: blue for a gain, orange for a loss
export const tone = (v) => (v >= 1 ? ' class="calc-up"' : v <= -1 ? ' class="calc-down"' : "");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// values: each box's number (NaN when empty); a box outside 0 to 3 keeps current law's weight and is named
export function readWeights(values, law) {
  const invalid = Object.keys(law).filter((k) => !(Number.isFinite(values[k]) && values[k] >= 0 && values[k] <= 3));
  const weights = Object.fromEntries(Object.keys(law).map((k) => [k, invalid.includes(k) ? law[k] : values[k]]));
  return { weights, invalid };
}

// result: calculate()'s output; the counts take changes of $1 or more, the dollar totals every change
// outside, zero: what students outside the district pages and $0-grant districts gave up; other: the rest of the gap
export function summarize({ rows, holdHarmless, ratio, outsideTaken = 0, zeroTaken = 0 }) {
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
  const value = shownUsd(gain) - shownUsd(loss);
  const items = [
    { label: "Students funded outside the district pages", value: -shownUsd(outside) },
    { label: "Districts with a $0 grant, whose local taxes cover the change", value: -shownUsd(zero) },
  ];
  const left = -value - items.reduce((t, x) => t + x.value, 0);
  if (left !== 0) items.push({ label: "Rounding", value: left });
  return { value, items };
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

// "The math"'s live worked example: one district (d, from the page's model) and its calculate() row (x) at ratio
export function workedExample(d, x, ratio) {
  const added = x.admw - d.ext;
  const local = d.local - (d.adj ?? 0);
  const last = { label: "State School Fund grant", value: usd(x.grant), total: true };
  if (x.gpg + d.trans - local < 0) last.note = "The grant is never less than $0.";
  const less = { label: "Less its local revenue", value: `− ${usd(local)}` };
  if (d.adj < 0) {
    less.label = "Less its local revenue, before the department's cap";
    less.note = '<a href="#calc-zero">See the note under the table</a>.';
  }
  return [
    { label: "Extended ADMw in the department's estimate", value: n4(d.ext) },
    { label: "Added by your weights, in the year the formula uses", value: `${added < 0 ? "−" : "+"}${n4(added)}` },
    { label: "Extended ADMw with your weights", value: n4(x.admw), total: true },
    { label: "Times its amount per ADMw ($4,500, adjusted for teacher experience)", value: `× ${cents(d.target)}` },
    { label: "Times the funding ratio", value: `× ${ratio.toFixed(9)}` },
    { label: "General Purpose Grant", value: usd(x.gpg), total: true },
    { label: "Plus its transportation grant", value: `+ ${usd(d.trans)}` },
    less,
    last,
    { label: "The department's 2026-27 estimate", value: usd(x.ode) },
    { label: "Change", value: signed(x.change), tone: tone(x.change) },
  ];
}

export const exampleHtml = (steps) =>
  steps
    .map(
      (x) =>
        `<tr${x.total ? ' class="calc-total"' : ""}><th scope="row">${esc(x.label)}${x.note ? `<span class="calc-hint">${x.note}</span>` : ""}</th><td${x.tone || ""}>${x.value}</td></tr>`,
    )
    .join("");

// The table's columns in either view: the state grant, or formula revenue (state grant plus local revenue), which is
// what the formula evens out
export const view = (rows, mode) =>
  mode === "formula"
    ? rows.map((x) => {
        const change = x.formula - x.odeFormula;
        return { ...x, ode: x.odeFormula, grant: x.formula, change, perWeighted: change / x.ext };
      })
    : rows;

export const LABELS = {
  sped: "Special education",
  el: "English learners",
  poverty: "Poverty",
  pregnant_parenting: "Pregnant and parenting",
};

// One district's students with extra weight, both years, and the weights in use
export const studentsHtml = (d, weights) =>
  Object.entries(LABELS)
    .map(
      ([k, label]) =>
        `<tr><th scope="row">${label}</th><td>${d.counts.cur[k].toFixed(2)}</td><td>${d.counts.prior[k].toFixed(2)}</td><td>${weights[k].toFixed(2)}</td></tr>`,
    )
    .join("");
