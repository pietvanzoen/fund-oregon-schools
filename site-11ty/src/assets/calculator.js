// The formula calculator page's imperative shell (#358): reads the page, runs ssf-formula.js and calculator-core.js,
// and writes the results back. All logic worth testing lives in those two modules.
import {
  balance,
  balanceHtml,
  countText,
  exampleHtml,
  groupHtml,
  groups,
  LOCALE_NAMES,
  localeOf,
  nextSort,
  perStudentNote,
  range,
  readWeights,
  rowHtml,
  SIZE_NAMES,
  shown,
  signed,
  sizeOf,
  spoken,
  studentsHtml,
  summarize,
  usd,
  view,
  weightNote,
  workedExample,
} from "./calculator-core.js";
import { calculate, KEYS } from "./ssf-formula.js";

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
  const r = calculate(model, weights);
  const s = summarize(r);
  $("calc-ratio").textContent = usd(r.ratio * 4500);
  $("calc-ratio-n").textContent = r.ratio.toFixed(9);
  const per = perStudentNote(r.ratio, law.ratio);
  $("calc-ratio-diff").textContent = per.text;
  setTone($("calc-ratio-diff"), per.tone);
  for (const k of KEYS) {
    const w = weightNote(weights[k], model.weights[k], students[k]);
    $(`w-${k}-diff`).textContent = w.text;
    setTone($(`w-${k}-diff`), w.tone);
    setTone($(`w-${k}`), w.tone);
  }
  $("calc-ratio-2").textContent = r.ratio.toFixed(9);
  $("calc-base").textContent = usd(r.weighted);
  $("calc-hold").textContent = usd(s.loss);
  $("calc-gain").textContent = usd(s.gain);
  $("calc-up").textContent = countText(s.up, "more");
  $("calc-down").textContent = countText(s.down, "less");
  const b = balance(s);
  $("calc-diff").textContent = signed(b.value);
  $("calc-balance").innerHTML = balanceHtml(b.items);
  // one spoken summary, once typing pauses, in place of three bare live numbers
  clearTimeout(said);
  said = setTimeout(() => {
    $("calc-say").textContent = spoken(s);
  }, 600);
  $("calc-by-size").innerHTML = groupHtml(groups(r.rows, bySize, SIZE_NAMES));
  $("calc-by-locale").innerHTML = groupHtml(groups(r.rows, byLocale, LOCALE_NAMES));
  const id = $("calc-ex").value;
  $("calc-ex-students").innerHTML = studentsHtml(
    model.districts.find((d) => d.id === id),
    weights,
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
  const rows = shown(view(r.rows, mode), { query, ...sort });
  $("calc-rows").innerHTML = rows.map(rowHtml).join("");
  $("calc-shown").textContent = query.trim() ? `${rows.length} of ${r.rows.length} districts` : "";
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
$("calc-reset").addEventListener("click", () => {
  for (const k of KEYS) $(`w-${k}`).value = model.weights[k];
  update(true);
});
update(true); // a browser can restore changed weights on back or reload
