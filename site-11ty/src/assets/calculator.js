// The formula calculator page's imperative shell (#358): reads the page, runs ssf-formula.js and calculator-core.js,
// and writes the results back. All logic worth testing lives in those two modules.
import {
  capNote,
  capValue,
  exampleHtml,
  groupHtml,
  groups,
  LOCALE_NAMES,
  localeOf,
  nextSort,
  outsideRow,
  range,
  readCap,
  readWeights,
  rowHtml,
  SIZE_NAMES,
  scatterPoints,
  shown,
  sizeOf,
  spoken,
  studentsHtml,
  summarize,
  sumNote,
  swarmSvg,
  tipHtml,
  usd,
  view,
  weightChips,
  weightNote,
  workedExample,
} from "./calculator-core.js";
import { calculate, KEYS, LAW_CAP } from "./ssf-formula.js";

const model = JSON.parse(document.getElementById("calc-data").textContent);
const $ = (id) => document.getElementById(id);
const heads = [...document.querySelectorAll(".calc-sort")];
let sort = { key: "name", dir: 1 };
let said;
// current law's results, for the side-by-side figures, and each weight's students statewide (2026-27 count)
const law = calculate(model, model.weights);
const students = Object.fromEntries(KEYS.map((k) => [k, model.districts.reduce((t, d) => t + d.counts.cur[k], 0)]));
const bySize = model.districts.map((d) => sizeOf(d.admr));
const byLocale = model.districts.map((d) => localeOf(d.locale));
const setTone = (el, tone) => {
  el.classList.remove("calc-up", "calc-down");
  if (tone) el.classList.add(tone);
};

let last; // the latest results, so the chart can be redrawn at a new width without the rest of the page
let points = [];
let drawn;
function drawChart() {
  const { r } = last;
  points = scatterPoints(r.rows, model.districts);
  const html = `${swarmSvg(points, $("calc-scatter").clientWidth)}<p class="calc-tip" hidden></p>`;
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
  let best;
  let near = 16;
  for (const c of svg.querySelectorAll("circle")) {
    const d = Math.hypot(
      box.left + c.cx.baseVal.value * scale - e.clientX,
      box.top + c.cy.baseVal.value * scale - e.clientY,
    );
    if (d < Math.max(near, c.r.baseVal.value * scale)) [best, near] = [c, d];
  }
  for (const c of svg.querySelectorAll(".on")) c.classList.remove("on");
  tip.hidden = !best;
  if (!best) return;
  best.classList.add("on");
  tip.innerHTML = tipHtml(points[best.dataset.i]);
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
        `Enter a number from ${range(k).join(" to ")}. Using current law's ${model.weights[k].toFixed(2)} until then.`;
    }
  }
  const cap = readCap($("w-cap").value);
  const r = calculate(model, weights, cap);
  const s = summarize(r);
  const c = capNote(model.districts, cap);
  $("w-cap-diff").textContent = c.text;
  setTone($("w-cap-diff"), c.tone);
  setTone($("w-cap"), c.tone);
  if ($("d-cap") !== document.activeElement) $("d-cap").value = $("w-cap").value;
  setTone($("d-cap"), c.tone);
  for (const k of KEYS) {
    // the special education weight applies to the students counted at the cap
    const w = weightNote(weights[k], model.weights[k], students[k] + (k === "sped" ? c.added : 0));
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
  $("calc-base").textContent = usd(r.weighted);
  $("calc-chips").innerHTML = weightChips(weights, model.weights, cap);
  $("calc-gain").textContent = usd(s.gain);
  $("calc-gain-pct").textContent = `${((s.gain / model.pot) * 100).toFixed(2)}%`;
  $("calc-hold").textContent = usd(s.loss);
  $("calc-counts").textContent = `${s.up} more, ${s.down} less`;
  $("calc-none").textContent = s.none;
  $("calc-chips-hint").hidden = !(s.up + s.down);
  last = { r, s };
  drawChart();
  // one spoken summary, once typing pauses, in place of three bare live numbers
  clearTimeout(said);
  said = setTimeout(() => {
    $("calc-say").textContent = spoken(s, model.pot);
  }, 600);
  $("calc-by-size").innerHTML = groupHtml(groups(r.rows, bySize, SIZE_NAMES));
  $("calc-by-locale").innerHTML = groupHtml(groups(r.rows, byLocale, LOCALE_NAMES));
  const id = $("calc-ex").value;
  $("calc-ex-students").innerHTML = studentsHtml(
    model.districts.find((d) => d.id === id),
    weights,
    cap,
  );
  $("calc-ex-rows").innerHTML = exampleHtml(
    workedExample(
      model.districts.find((d) => d.id === id),
      r.rows.find((x) => x.id === id),
      r.ratio,
      law.rows.find((x) => x.id === id),
      law.ratio,
    ),
  );
  const query = $("calc-filter").value;
  const mode = document.querySelector('input[name="calc-view"]:checked').value;
  const all = [...r.rows, outsideRow(r, model.ratio)];
  const rows = shown(view(all, mode), { query, ...sort });
  $("calc-rows").innerHTML = rows.map(rowHtml).join("");
  $("calc-sum").textContent = sumNote(all);
  $("calc-shown").textContent = query.trim() ? `${rows.length} of ${all.length} rows` : "";
}

for (const b of heads)
  b.addEventListener("click", () => {
    sort = nextSort(sort, b.dataset.sort);
    for (const h of heads) h.parentElement.removeAttribute("aria-sort");
    b.parentElement.setAttribute("aria-sort", sort.dir > 0 ? "ascending" : "descending");
    update();
  });
$("calc-form").addEventListener("input", () => update());
$("calc-form").addEventListener("change", () => update(true));
$("calc-filter").addEventListener("input", () => update());
$("calc-ex").addEventListener("change", () => update());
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
  $("w-cap").value = capValue(LAW_CAP);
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
