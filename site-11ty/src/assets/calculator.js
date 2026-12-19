// pattern: imperative shell
// The formula calculator page (#358): reads the page, runs ssf-formula.js, calculator-results.js and
// calculator-view.js, and writes the results back.

import { buildCsvFile } from "./calculator-csv.js";
import {
  buildGroups,
  buildOutsideRow,
  buildScatterPoints,
  computeSummary,
  computeWeightEffects,
  countStudents,
  findNearestDot,
  formatCapValue,
  getLocaleName,
  getSizeGroup,
  getWeightBounds,
  LOCALE_NAMES,
  readCap,
  readWeights,
  SIZE_NAMES,
} from "./calculator-results.js";
import {
  buildWeightChips,
  buildWorkedExample,
  filterVisibleRows,
  formatCapNote,
  formatShare,
  formatSpokenSummary,
  formatSumNote,
  formatUsd,
  formatWeightNote,
  getNextSort,
  renderExample,
  renderGroups,
  renderRow,
  renderStudents,
  renderSwarm,
  renderTip,
  renderWeightEffects,
  toModeRows,
} from "./calculator-view.js";
import { computeResults, KEYS, LAW_CAP } from "./ssf-formula.js";

const model = JSON.parse(document.getElementById("calc-data").textContent);
// biome-ignore lint/style/useNamingConvention: $ is the usual shorthand for a DOM lookup
const $ = (id) => document.getElementById(id);
const heads = [...document.querySelectorAll(".calc-sort")];
let sort = { key: "name", dir: 1 };
let said;
// current law's results, for the side-by-side figures, and each weight's students statewide (2026-27 count)
const law = computeResults(model, model.weights);
const bySize = model.districts.map((d) => getSizeGroup(d.admr.cur));
const byLocale = model.districts.map((d) => getLocaleName(d.locale));
function setTone(el, tone) {
  el.classList.remove("calc-up", "calc-down");
  if (tone) el.classList.add(tone);
}

let last; // the latest results, so the chart can be redrawn at a new width without the rest of the page
let points = [];
let drawn;
function drawChart() {
  const { r } = last;
  points = buildScatterPoints(r.rows, model.districts);
  const html = `${renderSwarm(points, $("calc-scatter").clientWidth)}<p class="calc-tip" hidden></p>`;
  // a tap on the chart blurs a weight box, which reruns update(): keep the open note when nothing changed
  if (html !== drawn) $("calc-scatter").innerHTML = drawn = html;
}
// hover or tap: the note for the nearest dot within 16px, as small dots are hard to hit
function showTip(e) {
  const tip = $("calc-scatter").querySelector(".calc-tip");
  const svg = $("calc-scatter").querySelector("svg");
  if (!svg) return;
  const box = svg.getBoundingClientRect();
  const scale = box.width / svg.viewBox.baseVal.width;
  const circles = [...svg.querySelectorAll("circle")];
  const dots = circles.map((c) => ({
    cx: box.left + c.cx.baseVal.value * scale,
    cy: box.top + c.cy.baseVal.value * scale,
    r: c.r.baseVal.value * scale,
  }));
  const best = circles[findNearestDot(dots, e.clientX, e.clientY)];
  for (const c of svg.querySelectorAll(".on")) c.classList.remove("on");
  tip.hidden = !best;
  if (!best) return;
  best.classList.add("on");
  tip.innerHTML = renderTip(points[best.dataset.i]);
  const at = $("calc-scatter").getBoundingClientRect();
  const x = box.left + best.cx.baseVal.value * scale - at.left;
  tip.style.left = `${Math.min(Math.max(x - tip.offsetWidth / 2, 0), at.width - tip.offsetWidth)}px`;
  tip.style.top = `${box.top + best.cy.baseVal.value * scale - at.top - tip.offsetHeight - 12}px`;
}
$("calc-scatter").addEventListener("pointermove", showTip);
$("calc-scatter").addEventListener("pointerdown", showTip);
$("calc-scatter").addEventListener("pointerleave", (e) => {
  if (e.pointerType === "mouse") showTip({ clientX: -1e4, clientY: -1e4 });
});

// shout: show input errors (on change, not on every keystroke, so a half-typed "0." doesn't flash one)
function update(shout = false) {
  const { weights, invalid } = readWeights(
    Object.fromEntries(KEYS.map((k) => [k, $(`w-${k}`).valueAsNumber])),
    model.weights,
  );
  for (const k of KEYS) {
    if (!invalid.includes(k)) {
      $(`w-${k}`).removeAttribute("aria-invalid");
      $(`w-${k}-error`).textContent = "";
    } else if (shout) {
      $(`w-${k}`).setAttribute("aria-invalid", "true");
      $(`w-${k}-error`).textContent =
        `Enter a number from ${getWeightBounds(k).join(" to ")}. Using current law's ${model.weights[k].toFixed(2)} until then.`;
    }
  }
  const cap = readCap($("w-cap").value);
  const r = computeResults(model, weights, cap);
  const s = computeSummary(r, model.pot);
  const c = formatCapNote(model.districts, cap);
  $("w-cap-diff").textContent = c.text;
  setTone($("w-cap-diff"), c.tone);
  setTone($("w-cap"), c.tone);
  if ($("d-cap") !== document.activeElement) $("d-cap").value = $("w-cap").value;
  setTone($("d-cap"), c.tone);
  const students = countStudents(model.districts, KEYS, cap);
  for (const k of KEYS) {
    const w = formatWeightNote(weights[k], model.weights[k], students[k]);
    $(`w-${k}-diff`).textContent = w.text;
    setTone($(`w-${k}-diff`), w.tone);
    setTone($(`w-${k}`), w.tone);
    // the side copy follows the form, except while it's the box being typed in
    const d = $(`d-${k}`);
    if (d !== document.activeElement) d.value = $(`w-${k}`).value;
    setTone(d, w.tone);
    d.toggleAttribute("aria-invalid", $(`w-${k}`).hasAttribute("aria-invalid"));
  }
  $("calc-ratio-2").textContent = r.ratio.toFixed(9);
  $("calc-base").textContent = formatUsd(r.weighted);
  $("calc-chips").innerHTML = buildWeightChips(weights, model.weights, cap);
  $("calc-gain").textContent = formatUsd(s.gain);
  $("calc-gain-pct").textContent = formatShare(s.share);
  $("calc-hold").textContent = formatUsd(s.loss);
  $("calc-counts").textContent = `${s.up} more, ${s.down} less`;
  $("calc-none").textContent = s.none;
  $("calc-chips-hint").hidden = !(s.up + s.down);
  last = { r, s, weights, cap };
  drawChart();
  // one spoken summary, once typing pauses, in place of three bare live numbers
  clearTimeout(said);
  said = setTimeout(() => {
    $("calc-say").textContent = formatSpokenSummary(s, model.pot);
  }, 600);
  // six more runs of the formula, so only while the panel is open; opening it reruns update()
  if ($("calc-effects-box").open)
    $("calc-effects").innerHTML = renderWeightEffects(computeWeightEffects(model, weights, cap));
  $("calc-by-size").innerHTML = renderGroups(buildGroups(r.rows, bySize, SIZE_NAMES));
  $("calc-by-locale").innerHTML = renderGroups(buildGroups(r.rows, byLocale, LOCALE_NAMES));
  const id = $("calc-ex").value;
  $("calc-ex-students").innerHTML = renderStudents(
    model.districts.find((d) => d.id === id),
    weights,
    cap,
  );
  $("calc-ex-rows").innerHTML = renderExample(
    buildWorkedExample(
      model.districts.find((d) => d.id === id),
      r.rows.find((x) => x.id === id),
      r.ratio,
      law.rows.find((x) => x.id === id),
      law.ratio,
      model.docs,
      model.ratio,
    ),
  );
  const query = $("calc-filter").value;
  const mode = document.querySelector('input[name="calc-view"]:checked').value;
  const all = [...r.rows, buildOutsideRow(r, model.ratio)];
  const rows = filterVisibleRows(toModeRows(all, mode), { query, ...sort });
  $("calc-rows").innerHTML = rows.map(renderRow).join("");
  $("calc-sum").textContent = formatSumNote(all, r);
  $("calc-shown").textContent = query.trim() ? `${rows.length} of ${all.length} rows` : "";
}

// the CSV of every step at the weights and cap in the boxes, saved from the page; the status goes to the live region
$("calc-csv").addEventListener("click", () => {
  const { weights, cap } = last;
  const { name, text } = buildCsvFile(model, weights, cap);
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  clearTimeout(said); // a pending summary would replace the status
  $("calc-say").textContent = `Downloaded ${name}, ${model.districts.length + 1} rows.`;
});

for (const b of heads)
  b.addEventListener("click", () => {
    sort = getNextSort(sort, b.dataset.sort);
    for (const h of heads) h.parentElement.removeAttribute("aria-sort");
    b.parentElement.setAttribute("aria-sort", sort.dir > 0 ? "ascending" : "descending");
    update();
  });
$("calc-form").addEventListener("input", () => update());
$("calc-form").addEventListener("change", () => update(true));
$("calc-filter").addEventListener("input", () => update());
$("calc-ex").addEventListener("change", () => update());
$("calc-effects-box").addEventListener("toggle", () => update());
$("calc-view").addEventListener("change", () => update());
// a district's name in the table opens its worked example (the link's #one-district-step-by-step scrolls there)
$("calc-rows").addEventListener("click", (e) => {
  const a = e.target.closest("a[data-ex]");
  if (!a) return;
  $("calc-ex").value = a.dataset.ex;
  update();
});
// the side copy of the weights writes into the form, which stays the one source
$("calc-dock").addEventListener("input", (e) => {
  $(`w-${e.target.dataset.k}`).value = e.target.value;
  update();
});
$("calc-dock").addEventListener("change", () => update(true));
$("calc-dock-reset").addEventListener("click", () => $("calc-reset").click());
$("calc-reset").addEventListener("click", () => {
  for (const k of KEYS) $(`w-${k}`).value = model.weights[k];
  $("w-cap").value = formatCapValue(LAW_CAP);
  update(true);
});
update(true); // a browser can restore changed weights on back or reload
// the chart is drawn to the box's width in pixels, so redraw only it, and only when that width changes
let drawnAt = $("calc-scatter").clientWidth;
const chartSize = new ResizeObserver(() => {
  if ($("calc-scatter").clientWidth === drawnAt) return;
  drawnAt = $("calc-scatter").clientWidth;
  drawChart();
});
chartSize.observe($("calc-scatter"));
