// The formula calculator page (#358): reruns ssf-formula.js on every change to a weight and redraws the summary and table
import { calculate, KEYS } from "./ssf-formula.js";

const model = JSON.parse(document.getElementById("calc-data").textContent);
const box = document.getElementById("calc-form");
const input = (k) => document.getElementById(`w-${k}`);
const body = document.getElementById("calc-rows");
const heads = [...document.querySelectorAll(".calc-sort")];
const usd = (v) => `$${Math.round(Math.abs(v)).toLocaleString("en-US")}`;
const signed = (v) => (Math.round(v) === 0 ? "$0" : `${v > 0 ? "+" : "−"}${usd(v)}`);
// colour repeats the sign, never replaces it: blue for a gain, orange for a loss
const tone = (v) => (v >= 1 ? ' class="calc-up"' : v <= -1 ? ' class="calc-down"' : "");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const trans = model.districts.reduce((s, d) => s + d.trans, 0);
let sortKey = "name";
let dir = 1;

function update() {
  // an empty or out-of-range box keeps current law's weight for that line, and says so
  const next = Object.fromEntries(
    KEYS.map((k) => {
      const v = input(k).valueAsNumber;
      const ok = Number.isFinite(v) && v >= 0 && v <= 3;
      if (ok) input(k).removeAttribute("aria-invalid");
      else input(k).setAttribute("aria-invalid", "true");
      document.getElementById(`w-${k}-error`).textContent = ok
        ? ""
        : `Enter a number from 0 to 3. Using current law's ${model.weights[k].toFixed(2)} until then.`;
      return [k, ok ? v : model.weights[k]];
    }),
  );
  const r = calculate(model, next);
  document.getElementById("calc-ratio").textContent = r.ratio.toFixed(9);
  document.getElementById("calc-ratio-2").textContent = r.ratio.toFixed(9);
  document.getElementById("calc-base").textContent = usd((model.pot - trans) / r.ratio);
  document.getElementById("calc-hold").textContent = usd(r.holdHarmless);
  const up = r.rows.filter((x) => x.change >= 1);
  const down = r.rows.filter((x) => x.change <= -1).length;
  const n = (k, more) => `${k || "No"} district${k > 1 ? "s get" : " gets"} ${more}`;
  document.getElementById("calc-gain").textContent = usd(up.reduce((t, x) => t + x.change, 0));
  document.getElementById("calc-up").textContent = n(up.length, "more");
  document.getElementById("calc-down").textContent = n(down, "less");
  const q = document.getElementById("calc-filter").value.trim().toLowerCase();
  const rows = r.rows
    .filter((x) => !q || `${x.name} ${x.county}`.toLowerCase().includes(q))
    .sort((a, b) => {
      const x = a[sortKey];
      const y = b[sortKey];
      return dir * (typeof x === "string" ? x.localeCompare(y) : x - y);
    });
  body.innerHTML = rows
    .map(
      (x) =>
        `<tr><th scope="row">${esc(x.name)}</th><td>${esc(x.county)}</td><td>${usd(x.ode)}</td><td>${usd(x.grant)}</td><td${tone(x.change)}>${signed(x.change)}</td><td${tone(x.change)}>${signed(x.perWeighted)}</td></tr>`,
    )
    .join("");
  document.getElementById("calc-shown").textContent = q ? `${rows.length} of ${r.rows.length} districts` : "";
}

for (const b of heads)
  b.addEventListener("click", () => {
    const text = b.dataset.sort === "name" || b.dataset.sort === "county";
    dir = sortKey === b.dataset.sort ? -dir : text ? 1 : -1; // numbers sort largest first on the first click
    sortKey = b.dataset.sort;
    for (const h of heads) h.parentElement.removeAttribute("aria-sort");
    b.parentElement.setAttribute("aria-sort", dir > 0 ? "ascending" : "descending");
    update();
  });
box.addEventListener("input", update);
document.getElementById("calc-filter").addEventListener("input", update);
document.getElementById("calc-reset").addEventListener("click", () => {
  for (const k of KEYS) input(k).value = model.weights[k];
  update();
});
