// pattern: functional core
// The /tools/ pages: the formula calculator and the list.
import path from "node:path";
import { buildCsvFile } from "../../../assets/calculator-csv.js";
import {
  buildGroups,
  buildOutsideRow,
  computeCapCost,
  computeOnTopAdded,
  computeWeightEffects,
  countStudents,
  formatCapValue,
  getLocaleName,
  getSizeGroup,
  getWeightBounds,
  LOCALE_NAMES,
  SIZE_NAMES,
} from "../../../assets/calculator-results.js";
import {
  buildWorkedExample,
  filterVisibleRows,
  formatCapNote,
  formatCents,
  formatSumNote,
  formatUsd,
  LABELS,
  renderExample,
  renderGroups,
  renderRow,
  renderStudents,
  renderWeightEffectsTable,
} from "../../../assets/calculator-view.js";
import { escapeHtml } from "../../../assets/html.js";
import { computeSum, KEYS, LAW_CAP } from "../../../assets/ssf-formula.js";
import { checkFormula } from "../../formula-check.js";
import { renderIcon } from "../../icons.js";
import { BLOB, REPO, SITE } from "../../site.js";
import { buildCiteCard } from "../cite.js";
import { escapeRegex, formatAmount } from "../format.js";
import { Page } from "../page.js";
import { COLUMN_NOTES } from "./calculator-columns.js";
import {
  checkOutside,
  checkScaledCounts,
  countWord,
  filterCalculatorChanges,
  findColumnProblems,
  formatExampleSentence,
  renderChangesList,
  renderCheckedMarkdown,
  renderColumnsMarkdown,
  renderEffectsMarkdown,
  renderReadingsMarkdown,
  renderStepsMarkdown,
} from "./calculator-method.js";

const DATA = "analysis/data/ssf_districts_2026-27.csv";
const STATE = "analysis/data/ssf_statewide_2026-27.csv";
const IDS = "analysis/data/district_ids.csv";
// the three documents each district's source column cites, by the page they're linked from (the worked example, the CSV)
const DOCS = {
  est: "ode/ssf/2026-27_ssf-estimates_2026-11-16.pdf",
  cur: "ode/ssf/2026-27_admw-breakout_2026-11-16.pdf",
  prior: "ode/ssf/2025-26_admw-breakout_2026-05-01.pdf",
};
const URL_PATH = "/tools/formula-calculator/";
// The statewide ADMw on the estimates' first page, which the data files don't hold
// shortcut: typed from p.1 of the Nov. 16 estimate, so a new estimate needs it changed here; move it to ssf_statewide_2026-27.csv then
const STATEWIDE_ADMW = 665340;
// shortcut: frozen from a one-off run on Dec. 18, 2026 with the special education count's rounding to hundredths off,
// caps 12% to 20% in steps of 1%, current weights: the most a district's grant moves (North Clackamas SD 12 at 14%)
const ROUNDING_COST = "$57";
const METHOD_URL = `${URL_PATH}method/`;
// a blank or missing cell is NaN, not 0, so checkFormula catches it
function toNumber(r, k) {
  return r[k] === "" || r[k] === undefined ? Number.NaN : Number(r[k]);
}
function buildStatewide(tables) {
  return Object.fromEntries(tables[path.basename(STATE)].map((r) => [r.id, toNumber(r, "value")]));
}

// The page each of a district's three source documents prints it on, from its source column (NaN if one is missing)
function findPageNumber(source, doc) {
  return Number(source.match(new RegExp(`\\[SRC:${escapeRegex(doc)} p\\.(\\d+)\\]`))?.[1]);
}

// Each weight's box but small's (its own box scales set amounts): its key and who gets the weight; the names are LABELS
export const FIELDS = [
  ["sped", "each student in special education"],
  ["el", "each student in an English learner program"],
  ["poverty", "each student in poverty"],
  ["foster_nd", "each student in foster care or in a facility for neglected and delinquent children"],
  ["pregnant_parenting", "each student in a pregnant and parenting program"],
];

// The calculator's model from analysis/data's tables (file name -> rows); the page embeds it, golden-cases.test.js uses it
export function buildFormulaModel(tables) {
  const state = buildStatewide(tables);
  // the printed counts have two decimals; a sum keeps them, so the CSV shows 367.07 and not 367.07000000000005
  const add = (a, b) => Math.round((a + b) * 100) / 100;
  const counts = (r, y) => ({
    sped: add(toNumber(r, `sped_${y}`), toNumber(r, `sped_above_cap_${y}`)),
    el: toNumber(r, `el_${y}`),
    poverty: toNumber(r, `poverty_${y}`),
    foster_nd: toNumber(r, `foster_nd_${y}`),
    pregnant_parenting: toNumber(r, `pregnant_parenting_${y}`),
    small: add(toNumber(r, `remote_elem_${y}`), toNumber(r, `small_hs_${y}`)), // the small school corrections, in ADMw
  });
  const locale = Object.fromEntries(tables[path.basename(IDS)].map((r) => [r.id, toNumber(r, "nces_locale")]));
  return {
    pot: state.district_pot,
    ratio: state.funding_ratio,
    transportation: state.transportation_total,
    weights: {
      sped: state.weight_sped,
      el: state.weight_el,
      poverty: state.weight_poverty,
      foster_nd: state.weight_foster_nd,
      pregnant_parenting: state.weight_pregnant_parenting,
      small: 1,
    },
    districts: tables[path.basename(DATA)].map((r) => ({
      id: r.id,
      name: r.district,
      county: r.county,
      ext: toNumber(r, "extended_admw"),
      cur: toNumber(r, "admw_2026_27"),
      prior: toNumber(r, "admw_2025_26"),
      target: toNumber(r, "target_per_admw"),
      trans: toNumber(r, "transportation_grant"),
      local: toNumber(r, "local_revenue"),
      adj: toNumber(r, "revenue_adjustment"),
      ssf: toNumber(r, "ssf_grant"),
      gpg: toNumber(r, "general_purpose_grant"),
      pages: Object.fromEntries(Object.entries(DOCS).map(([k, f]) => [k, findPageNumber(r.source, f)])),
      counts: { cur: counts(r, "2026_27"), prior: counts(r, "2025_26") },
      // the child count before the special education cap, and the department's count at 11% (#396)
      iep: {
        cur: { child: toNumber(r, "sped_child_count_2026_27"), capped: toNumber(r, "sped_2026_27") },
        prior: { child: toNumber(r, "sped_child_count_2025_26"), capped: toNumber(r, "sped_2025_26") },
      },
      admr: { cur: toNumber(r, "admr_2026_27"), prior: toNumber(r, "admr_2025_26") },
      postgrad: { cur: toNumber(r, "postgrad_2026_27"), prior: toNumber(r, "postgrad_2025_26") },
      locale: locale[r.id],
    })),
  };
}

// The calculator's closed panel: each weight raised by 0.1 from the reader's weights (calculator.js fills it when open)
function renderEffectsPanel(p, model) {
  const effects = computeWeightEffects(model, model.weights);
  return `<details id="calc-effects-box" class="calc-why"><summary>Which weight moves the most money from here?</summary>${p.render(
    `Each row of the table below raises one weight by 0.1 from the weights and cap above, with the others as they are. The total stays the same, so the added weighted students lower the funding ratio for every district. Money moved is what every district that gets more gains. Share moved is that money as a share of what the added weighted students are worth at the funding ratio before the change; the rest goes back to the same districts through the lower ratio. It compares weights for small and large groups alike, and it is high when a group's students are concentrated in a few districts. Get more and get less count changes that round to $1 or more. The [method page](${METHOD_URL}#which-weights-move-the-most-money) explains more.`,
    "tools/formula-calculator",
  )}${renderWeightEffectsTable(effects, "calc-effects")}</details>`;
}

export function buildToolPages(ctx, pages) {
  const { tables } = ctx;
  // Tools: the formula calculator (adr/20261209-1246-tools-pages-for-calculators.md) and the /tools/ list
  const state = buildStatewide(tables);
  // the documents' addresses, the estimates' date and the page's address go in the page's data and the CSV
  const model = {
    ...buildFormulaModel(tables),
    docs: Object.fromEntries(Object.entries(DOCS).map(([k, f]) => [k, buildCiteCard(ctx, "SRC", f).url])),
    date: ctx.srcInfo[DOCS.est]?.date,
    url: `${SITE}${URL_PATH}`,
  };
  const base = checkFormula(model); // fails the build if the formula stops matching ODE's printed grants
  const tableRows = [...base.rows, buildOutsideRow(base, model.ratio)];
  // the current-law CSV, written beside the page by the build (src/files.11ty.js) so the link works without JavaScript
  const current = buildCsvFile(model, model.weights, LAW_CAP);
  ctx.files.push({ path: `${URL_PATH}${current.name}`, text: current.text });
  const billions = (v) => formatAmount((v / 1e9).toFixed(2), "$B");
  const trans = computeSum(model.districts, (d) => d.trans);
  const students = countStudents(model.districts, KEYS);
  const E = "[SRC:ode/ssf/2026-27_ssf-estimates_2026-11-16.pdf p.1]";
  const B = "[SRC:ode/ssf/2026-27_admw-breakout_2026-11-16.pdf p.1]";
  const ORS = "[SRC:legislature/ors/ors327.html]";
  const B25 = "[SRC:ode/ssf/2025-26_admw-breakout_2026-05-01.pdf p.1]";
  const EXAMPLE = "1925"; // Molalla River SD 35, the district formula-worked-example uses
  const p = new Page(ctx, "tool:formula-calculator", URL_PATH, "State School Fund formula calculator");
  const smallField = `<div class="calc-field"><label for="w-small">${LABELS.small}</label><input id="w-small" name="small" type="number" min="${getWeightBounds("small")[0]}" max="${getWeightBounds("small")[1]}" step="0.1" value="1" inputmode="decimal" aria-describedby="w-small-hint w-small-error"><p id="w-small-hint" class="calc-hint">Scales the set amounts the law adds for remote small elementary schools and small high schools, from 0.5 to 2. Current law: 1.00, at which they add ${Math.round(students.small).toLocaleString("en-US")} weighted students to the 2026-27 count.</p><p id="w-small-diff" class="calc-delta"></p><p id="w-small-error" class="calc-error" aria-live="polite"></p></div>`;
  // the special education cap, from 11% to 20% or none (#396)
  const capOptions = [...Array.from({ length: 10 }, (_, i) => [String(11 + i), `${11 + i}%`]), ["none", "No cap"]]
    .map(([v, label]) => `<option value="${v}"${v === formatCapValue(LAW_CAP) ? " selected" : ""}>${label}</option>`)
    .join("");
  const overCap = model.districts.filter((d) => d.iep.cur.child > d.counts.cur.sped).length;
  // the cap paragraph's estimates, at the 12% the Governor's budget pays for
  const toward = formatCapNote(model.districts, 0.12).added;
  const onTop = computeOnTopAdded(model.districts, 0.12);
  const capField = `<div class="calc-field"><label for="w-cap">Special education cap</label><select id="w-cap" name="cap" aria-describedby="w-cap-hint">${capOptions}</select><p id="w-cap-hint" class="calc-hint">The share of a district's resident students the formula counts in special education. The department can approve more above 11%; those students count toward a higher cap. Current law: 11%, at which ${overCap} districts have more students in special education than the formula counts in 2026-27.</p><p id="w-cap-diff" class="calc-delta"></p></div>`;
  const field = ([k, who]) =>
    `<div class="calc-field"><label for="w-${k}">${LABELS[k]}</label><input id="w-${k}" name="${k}" type="number" min="${getWeightBounds(k)[0]}" max="${getWeightBounds(k)[1]}" step="0.05" value="${model.weights[k]}" inputmode="decimal" aria-describedby="w-${k}-hint w-${k}-error"><p id="w-${k}-hint" class="calc-hint">Extra weight for ${who}. Current law: ${model.weights[k].toFixed(2)}. Applies to ${Math.round(students[k]).toLocaleString("en-US")} students in the 2026-27 count.</p><p id="w-${k}-diff" class="calc-delta"></p><p id="w-${k}-error" class="calc-error" aria-live="polite"></p></div>`;
  // the cap sits next to the special education weight
  const form = field(FIELDS[0]) + capField + FIELDS.slice(1).map(field).join("") + smallField;

  const rows = filterVisibleRows(tableRows, { query: "", key: "name", dir: 1 }).map(renderRow).join("");
  const bySize = model.districts.map((d) => getSizeGroup(d.admr.cur));
  const byLocale = model.districts.map((d) => getLocaleName(d.locale));
  const unplaced = model.districts.filter((_d, i) => !byLocale[i] || !bySize[i]).map((d) => d.name);
  if (unplaced.length) throw new Error(`formula calculator: no size or locale for ${unplaced.join(", ")}`);
  const groupTable = (id, caption, first, names, of) =>
    `<h3 id="${id}-h">${caption}</h3><section class="scroll" tabindex="0" aria-labelledby="${id}-h"><table class="calc-groups" aria-labelledby="${id}-h"><thead><tr><th scope="col">${first}</th><th scope="col">Districts</th><th scope="col">Get more</th><th scope="col">Get less</th><th scope="col">No change</th><th scope="col">Total change</th><th scope="col">Change, % of funding</th></tr></thead><tbody id="${id}">${renderGroups(buildGroups(base.rows, of, names))}</tbody></table></section>`;
  const sort = (key, label) => `<button type="button" class="calc-sort" data-sort="${key}">${label}</button>`;
  p.body =
    p.render(
      `This calculator changes the extra weight the State School Fund formula gives some students, or its cap on special education students, and shows how each school district's 2026-27 grant would change, with the total the state shares out held where it is ${ORS}. It starts from the Oregon Department of Education's Nov. 16, 2026, estimate of every district's grant ${E} ${B}.

The results are our own illustrative calculation, not department figures. Student counts stay as the department counted them; only the weights and the special education cap change.`,
      "tools/formula-calculator",
    ) +
    `<h2>Weights and cap to try</h2><div id="calc-form" class="calc-form">${form}<p class="calc-actions"><button type="button" id="calc-reset" class="btn btn-2">Back to current law</button></p></div>` +
    `<details class="calc-why"><summary>Why only these weights?</summary>${p.render(
      `These five are the only per-student weights the department prints with a student count for every district ${B}. Special education here includes students the department approved above the 11% cap, which has its own box. The law gives 0.25 to students in poverty, in foster care and in facilities for neglected and delinquent children in one term, but counts poverty from Census Bureau data and the other two from the Department of Human Services ${ORS}. The department prints poverty on its own line and the other two together ${B}, so each line has its own box.

- **Union high school (0.2) and elementary-only (minus 0.1):** in the law ${ORS}, but the department's breakout prints no line or count for them ${B}.
- **Remote small elementary and small high school corrections:** not a weight per student. The law adds a set amount for each small school ${ORS}, and the department prints only that amount ${B}. Raising a weight makes those amounts a smaller share of the total, so the calculator has a separate box that scales them.
- **Post-graduate scholars (minus 0.25):** printed, but no district has any in 2026-27 ${B}, so changing it changes nothing.
- **The 2.0 limit on a student's combined extra weight:** a limit, not a weight. It doesn't count the weights for poverty, foster care and neglected and delinquent children, or for small schools ${ORS}. The department publishes no student-level counts to model it with.`,
      "tools/formula-calculator",
    )}</details>${renderEffectsPanel(p, model)}` +
    `<h2>What changes</h2><dl id="calc-summary" class="calc-summary">` +
    `<div><dt>What you changed</dt><dd><span id="calc-chips" class="calc-chips">None: current law</span></dd></div>` +
    `<div><dt>${renderIcon("up", "i calc-i-up")}Money shifted</dt><dd><span id="calc-gain">$0</span><span class="calc-hint"><span id="calc-gain-pct">0.00%</span> of the ${billions(model.pot)} the formula shares in 2026-27.</span></dd></div>` +
    `<div><dt>${renderIcon("down", "i calc-i-down")}Cost to hold every district harmless</dt><dd><span id="calc-hold">$0</span><span class="calc-hint">What the state would add, on top of the formula, so no district gets less than the department's estimate.</span></dd></div>` +
    `<div><dt>Districts</dt><dd><span id="calc-counts">0 more, 0 less</span><span class="calc-hint"><span id="calc-none">${base.rows.length}</span> with no change.</span></dd></div></dl><p id="calc-say" class="vh" aria-live="polite"></p>` +
    `<div class="calc-notes">${p.render(
      `**One school year.** These figures are for 2026-27, the second year of the 2025-27 budget. The Legislature sets the State School Fund for two years: ${billions(state.ssf_2025_27)} for school districts and education service districts in 2025-27, split 49/51 between the years, so ${billions(state.ssf_2026_27)} in 2026-27 ${E} [SRC:ode/ssf/2026-27_ssf-estimates_2026-11-16.pdf p.2]. The formula's total also counts local revenue, mostly property taxes.

Weights don't change the formula's total, ${formatUsd(model.pot)} (<a href="#the-math">see The math</a>), so money added to some districts comes out of others. Money shifted and the cost to hold every district harmless differ by what Programs outside districts and the districts with a $0 grant gain or lose (see the sentence under the district table). Counts include changes that round to $1 or more.`,
      "tools/formula-calculator",
    )}</div>` +
    `<h2>Who gains and loses</h2>` +
    `<figure class="calc-fig"><figcaption><strong>Each district's change, as a share of its funding.</strong><span class="calc-hint">One dot per district with a grant, sized by resident students; dots stack where they would overlap. Funding is the state grant plus local revenue. Blue gets more and orange less: a district gets more when your weights raise its weighted student count faster than the state average. The table further down lists every district.</span></figcaption><div id="calc-scatter"></div></figure>` +
    p.render(
      `Each district's change, added up by kind of district: by size, in resident students (ADMr) in 2026-27 ${B}, and by the locale type the National Center for Education Statistics gives each district [SRC:reference/nces/2024-25_edge-geocode-public-lea.zip]. Change, % of funding is the group's total change as a share of its formula funding, the state grant plus local revenue. Counts include changes that round to $1 or more.`,
      "tools/formula-calculator",
    ) +
    groupTable("calc-by-size", "By size", "Resident students", SIZE_NAMES, bySize) +
    groupTable("calc-by-locale", "By locale type", "Locale type", LOCALE_NAMES, byLocale) +
    p
      .render(
        `NCES sorts schools into 12 locales, such as large city or rural fringe, in four types: city, suburb, town and rural [SRC:reference/nces/edge-geocode-public-techdoc.pdf p.10]. A district gets the locale of the schools that enroll a majority of its students, not of where the district sits. If no single locale has a majority but one type does, such as rural, the district gets that type's locale with the most students, such as rural fringe. Otherwise it gets the locale with the largest share of its schools, weighted by enrollment [SRC:reference/nces/edge-geocode-public-techdoc.pdf p.10]. This table groups districts by locale type. A large district can span several types [SRC:reference/nces/edge-geocode-public-techdoc.pdf p.10].`,
        "tools/formula-calculator",
      )
      .replace("<p>", '<p class="calc-hint">') +
    `<h2>District by district</h2>` +
    p
      .render(
        "2026-27 estimate is the department's Nov. 16, 2026, estimate of each district's grant for the 2026-27 school year. Your weights is the grant with the weights above. A district with more local revenue, mostly property taxes, gets less from the state for the same students, so switch to state plus local to compare what districts have in all. Per ADMw divides the change by the district's ADMw, its weighted enrollment, as the 2026-27 estimate counts it: the larger of this year's and last year's.",
        "tools/formula-calculator",
      )
      .replace("<p>", '<p class="calc-hint">') +
    `<fieldset id="calc-view" class="calc-view"><legend>Show</legend><label><input type="radio" name="calc-view" value="grant" checked> State grant</label><label><input type="radio" name="calc-view" value="formula"> State plus local revenue</label></fieldset>` +
    `<p class="calc-filter"><label for="calc-filter">Filter by district or county</label><input id="calc-filter" type="search" autocomplete="off" aria-describedby="calc-shown"><span id="calc-shown" class="calc-hint" aria-live="polite"></span></p>` +
    `<section class="scroll" tabindex="0" aria-label="District table"><table class="calc-table"><thead><tr><th scope="col" aria-sort="ascending">${sort("name", "District")}</th><th scope="col">${sort("county", "County")}</th><th scope="col">${sort("ode", "2026-27 estimate")}</th><th scope="col">${sort("grant", "Your weights")}</th><th scope="col">${sort("change", "Change")}</th><th scope="col">${sort("perWeighted", "Per ADMw")}</th></tr></thead><tbody id="calc-rows">${rows}</tbody></table></section>` +
    `<p id="calc-sum" class="calc-hint calc-note">${formatSumNote(tableRows, base)}</p>` +
    p
      .render(
        `\\* **$0 grant.** The department's estimate counts at least as much local revenue, mostly property taxes, as each of these ${base.rows.filter((r) => r.ode <= 0).length} districts' formula amount, so the state pays them nothing ${E}. It prints their local revenue equal to the formula amount, with a negative Revenue Adjustment for the rest; only these districts have one ${E}. By our reading, that adjustment is the amount above the formula, so the calculation adds it back: one of these districts gets a grant here only once its formula amount passes its full local revenue.`,
        "tools/formula-calculator",
      )
      .replace("<p>", '<p id="calc-zero" class="calc-hint calc-note">') +
    `<h2>The math</h2>` +
    p.render(
      `The formula shares a fixed amount. Transportation grants come off the top, and one multiplier, the funding ratio, spreads the rest over every weighted student in the state ${ORS} ${E}.`,
      "tools/formula-calculator",
    ) +
    `<table><thead><tr><th scope="col">Step</th><th scope="col">Amount</th></tr></thead><tbody class="calc-math">` +
    `<tr><th scope="row">Money for district formula revenue, 2026-27 (state and local)</th><td>${formatUsd(model.pot)}</td></tr>` +
    `<tr><th scope="row">Less transportation grants</th><td>−${formatUsd(trans)}</td></tr>` +
    `<tr><th scope="row">Left for General Purpose Grants</th><td>${formatUsd(model.pot - trans)}</td></tr>` +
    `<tr><th scope="row">Divided by every weighted student at $4,500, adjusted for teacher experience (including students the department funds outside the district pages)</th><td id="calc-base">${formatUsd((model.pot - trans) / base.ratio)}</td></tr>` +
    `<tr class="calc-total"><th scope="row">Funding ratio</th><td id="calc-ratio-2">${base.ratio.toFixed(9)}</td></tr></tbody></table>` +
    p.render(
      `Then, for each district, the General Purpose Grant is its weighted students times $4,500 plus $25 for each year its teachers' average experience is above the state's (less for each year below), times the funding ratio. Its grant is that plus its transportation grant, minus its local revenue, and never less than $0 ${ORS} [SRC:ode/ssf/2026-27_ssf-estimates_2026-11-16.pdf p.13]. Raising a weight or the special education cap adds weighted students, so the divisor grows and the ratio falls for every district. [[visual:formula-worked-example]] explains each step with one district's student counts.

### One district, step by step

The tables below show one district's students, the weight each group gets and the weighted enrollment (ADMw) they add up to, then work it through at current law and at the weights above, side by side, and change with them. Pick a district here or by its name in the table above. A hand calculation from these numbers can differ by a dollar, because each amount is rounded.`,
      "tools/formula-calculator",
    ) +
    `<p class="calc-filter"><label for="calc-ex">District</label><select id="calc-ex">${[...model.districts]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((d) => `<option value="${d.id}"${d.id === EXAMPLE ? " selected" : ""}>${d.name}</option>`)
      .join("")}</select></p>` +
    `<table class="calc-students"><thead><tr><th scope="col">Students</th><th scope="col">2026-27</th><th scope="col">2025-26</th><th scope="col">Weight</th></tr></thead><tbody id="calc-ex-students">${renderStudents(
      model.districts.find((d) => d.id === EXAMPLE),
      model.weights,
    )}</tbody></table>` +
    `<section class="scroll" tabindex="0" aria-label="Worked example"><table class="calc-ex" role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Step</th><th scope="col" role="columnheader">Current law</th><th scope="col" role="columnheader">Your weights</th><th scope="col" role="columnheader">Department</th></tr></thead><tbody id="calc-ex-rows" class="calc-math" role="rowgroup">${renderExample(
      buildWorkedExample(
        model.districts.find((d) => d.id === EXAMPLE),
        base.rows.find((x) => x.id === EXAMPLE),
        base.ratio,
        base.rows.find((x) => x.id === EXAMPLE),
        base.ratio,
        model.docs,
        model.ratio,
      ),
    )}</tbody></table></section>` +
    `<p class="calc-actions"><button type="button" id="calc-csv" class="btn btn-2">Download this calculation (CSV)</button></p>` +
    `<p class="calc-hint">The file has a row for every district and a column for every step above, at the weights and cap you set. <a href="${URL_PATH}${current.name}" download>Download the current-law file</a>, which works without JavaScript. A spreadsheet set to use a comma for decimals may misread the numbers.</p>` +
    p.render(
      `## Method and data

The calculation starts from the Oregon Department of Education's Nov. 16, 2026, estimate of every district's grant ${E} ${B}. It reworks the part of the formula that shares the total among districts by weighted students ${ORS}, at the weights and special education cap you pick. The money the department shares among districts, ${formatUsd(model.pot)}, stays where it is ${E}. At current law, the calculation gives back every printed General Purpose Grant and grant to within $1.

### What it leaves out

The results leave out the following, so they are not forecasts of any district's payment.

- **The weights and limits** listed under "Why only these weights?" above, including the 2.0 limit on a student's combined extra weight.
- **Grants to education service districts and high-cost disability grants** ${E}.
- **Any change in enrollment.**
- **Final payments.** These figures are November estimates, not final payments ${E}.

The [method page](${METHOD_URL}) gives [every step as a spreadsheet formula](${METHOD_URL}#the-steps), the readings the calculation makes, how it was checked, the data files with their columns and the changes to this calculator.
`,
      "tools/formula-calculator",
    ) +
    `<script type="application/json" id="calc-data">${JSON.stringify(model, (k, v) => (k === "transportation" ? undefined : v)).replace(/</g, "\\u003c")}</script><script type="module" src="/assets/calculator.js"></script>`;
  // the weights again, kept in view in the side column on a wide screen, so they can change while reading the results
  const DOCK = [...FIELDS.map(([k]) => k), "small"];
  const dockField = (k) =>
    `<p class="calc-dock-f"><label for="d-${k}">${LABELS[k]}</label><input id="d-${k}" data-k="${k}" type="number" min="${getWeightBounds(k)[0]}" max="${getWeightBounds(k)[1]}" step="${k === "small" ? 0.1 : 0.05}" value="${model.weights[k]}" inputmode="decimal"></p>`;
  const capDock = `<p class="calc-dock-f"><label for="d-cap">Special education cap</label><select id="d-cap" data-k="cap">${capOptions}</select></p>`;
  const dock = dockField(DOCK[0]) + capDock + DOCK.slice(1).map(dockField).join("");
  Object.assign(p, {
    sideEnd: `<section class="box side-box calc-dock" aria-labelledby="dock-h"><h2 class="side-title" id="dock-h">Change weights and cap</h2><div id="calc-dock">${dock}</div><p class="calc-dock-f"><button type="button" id="calc-dock-reset" class="btn btn-2">Back to current law</button></p></section>`,
    sourceFile: [DATA, STATE, IDS, "site-11ty/src/assets/ssf-formula.js"],
    seo: "Oregon school funding formula calculator",
    description:
      "Change the State School Fund formula's student weights or special education cap and see each Oregon school district's 2026-27 grant, at the same total.",
    boxes: true,
    wide: true,
    crumbs: [
      ["Home", "/"],
      ["Tools", "/tools/"],
    ],
  });
  pages.push(p);

  // The method page: the steps as spreadsheet formulas, the readings, the checks, the data and the changes
  const headers = {
    ...Object.fromEntries([DATA, STATE, IDS].map((f) => [path.basename(f), Object.keys(tables[path.basename(f)][0])])),
    [current.name]: current.text.split("\n", 1)[0].split(","),
  };
  const problems = findColumnProblems(COLUMN_NOTES, headers);
  if (problems.length)
    throw new Error(`formula calculator: column descriptions (calculator-columns.js):\n  ${problems.join("\n  ")}`);
  const ex = model.districts.find((d) => d.id === EXAMPLE);
  const zeroDistricts = base.rows.filter((r) => r.ode <= 0).length;
  // the readings table says only $0-grant districts have a negative Revenue Adjustment: stop the build if the data stops saying it
  const negative = model.districts.filter((d) => (d.adj ?? 0) < 0);
  if (negative.length !== zeroDistricts || negative.some((d) => d.ssf > 0))
    throw new Error("formula calculator: the readings say only $0-grant districts have a negative Revenue Adjustment");
  const outsideSums = checkOutside(model, base.outside, STATEWIDE_ADMW);
  const scaled = checkScaledCounts(model.districts);
  const odd = scaled.odd;
  const tag = (doc, page) => `[SRC:${doc}${page ? ` p.${page}` : ""}]`;
  const f = {
    E1: E,
    EP2: tag(DOCS.est, 2),
    EP13: tag(DOCS.est, 13),
    EALL: tag(DOCS.est),
    B,
    B25,
    ORS,
    W: "[SRC:ode/ssf/2013-11-15_sftf-definition-of-weights.pdf p.11]",
    GB: "[SRC:gov/budget/2027-29_gb_education.pdf p.2]",
    HB: "[SRC:legislature/bills/2025R1_HB2953_introduced.pdf p.1]",
    pot: formatUsd(model.pot),
    outside: formatCents(base.outside),
    example: formatExampleSentence(ex, model.ratio),
    zero: countWord(zeroDistricts),
    toward,
    onTop,
    cost: `$${(computeCapCost(toward, base.ratio) / 1e6).toFixed(1)} million`,
    districts: model.districts.length,
    gap: `$${Math.max(...base.rows.map((r) => Math.abs(r.grant - r.ode))).toFixed(3)}`,
    outsideStudents: outsideSums.fromRatio.toLocaleString("en-US", { maximumFractionDigits: 1 }),
    outsideSummed: outsideSums.summed.toLocaleString("en-US", { maximumFractionDigits: 2 }),
    ratioGap: outsideSums.gap.toFixed(7),
    scaled,
    oddWord: countWord(odd.length),
    // each odd district once, with its years: "Crook County SD (2025-26), ... and South Harney SD 33 (2025-26)"
    oddNames: [...Map.groupBy(odd, (o) => o.name)]
      .map(([name, list]) => `${name} (${list.map((o) => o.year).join(" and ")})`)
      .join(", ")
      .replace(/, ([^,]*)$/, " and $1"),
    roundingCost: ROUNDING_COST,
  };
  const FILES = [
    {
      file: path.basename(DATA),
      title: "District figures",
      about: `The department's figures for every district, from its estimate and its two ADMw breakouts, in [\`${DATA}\`](${BLOB}${DATA}). Each district's source cell names the pages.`,
    },
    {
      file: path.basename(STATE),
      title: "Statewide figures and weights",
      about: `The money the formula shares, the funding ratio, the transportation total and the weights, in [\`${STATE}\`](${BLOB}${STATE}).`,
    },
    {
      file: path.basename(IDS),
      title: "District numbers and locales",
      about: `Each district's national and Census numbers and its locale, in [\`${IDS}\`](${BLOB}${IDS}).`,
    },
    {
      file: current.name,
      title: "The calculation's CSV",
      about: `A row for every district and one for Programs outside districts, with a column for each step. The calculator's button writes the same columns at the weights and cap you set.`,
    },
  ];
  const m = new Page(ctx, "tool:formula-calculator-method", METHOD_URL, "Formula calculator: method and data");
  m.body = m.render(
    `The formula calculator's grants can be rebuilt in a spreadsheet from the steps below and a CSV of every step. This page is the detail behind the calculator's [Method and data](${URL_PATH}#method-and-data) section. The calculator starts from the Oregon Department of Education's Nov. 16, 2026, estimate ${E} ${B}, and the <a href="${URL_PATH}${current.name}" download>current-law CSV</a> has a row for every district and a column for every step.

## The steps

${renderStepsMarkdown(f)}

## Our readings

${renderReadingsMarkdown(f)}

${renderEffectsMarkdown({ ...f, overCap, effects: computeWeightEffects(model, model.weights) })}

## How the calculation was checked

${renderCheckedMarkdown(f)}

## Data

The calculator reads three data files in the archive, and its CSV holds every step. The data files are these.

- **Every district's figures:** [\`${DATA}\`](${BLOB}${DATA})
- **Statewide figures and weights:** [\`${STATE}\`](${BLOB}${STATE})
- **Each district's locale:** [\`${IDS}\`](${BLOB}${IDS})

The CSV for current law is <a href="${URL_PATH}${current.name}" download><code>${current.name}</code></a>. The columns of all four files follow.

${renderColumnsMarkdown(FILES, COLUMN_NOTES)}

## Changes

The formula calculator has changed on these dates, newest first. The list comes from [What's new](/updates/).

${renderChangesList(filterCalculatorChanges(ctx.updates), REPO)}

What the calculation leaves out is listed under [What it leaves out](${URL_PATH}#what-it-leaves-out) on the calculator.`,
    "tools/formula-calculator",
  );
  Object.assign(m, {
    sourceFile: [
      "site-11ty/src/_includes/archive/pages/calculator-method.js",
      "site-11ty/src/_includes/archive/pages/calculator-columns.js",
      "analysis/updates.csv",
    ],
    seo: "How the Oregon school funding calculator works",
    description:
      "Every step of the State School Fund formula calculator as a spreadsheet formula, the readings it makes, how it was checked and its data files.",
    boxes: true,
    wide: true,
    crumbs: [
      ["Home", "/"],
      ["Tools", "/tools/"],
      ["Formula calculator", URL_PATH],
    ],
  });
  pages.push(m);

  const t = new Page(ctx, "tools", "/tools/", "Tools");
  t.body = `<ul class="topic-list box"><li><a class="list-link" href="${p.url}">${escapeHtml(p.title)}</a><p>${escapeHtml(p.description)}</p></li></ul>`;
  Object.assign(t, {
    sourceFile: "site-11ty/src/_includes/archive/pages/tools.js",
    seo: "Tools for exploring Oregon school funding",
    description:
      "Interactive tools for exploring how Oregon school funding could change, each labelled as our own work.",
  });
  pages.push(t);
}
