// The bars visual.

import { esc } from "../../../assets/html.js";
import { barMoney, money } from "../format.js";
import { barRow, fill, rowOf, vizLinks } from "./rows.js";

// Bars as a table drawn with our own CSS, from $0 (adr/20261202-2144-simpler-bar-charts.md). Each label says what kind of
// figure its bar is, so colour is never the only cue. Under it, one section is both the notes and the text version:
// each bar's label, value and note (a stacked bar's parts are listed under it), then the chart's notes; collapsed where the chart is embedded, open on its own page.
export function barsHtml(ctx, v, here) {
  const max = Math.max(...v.bars.map((b) => Number(barRow(ctx, v, b).value)));
  // gridlines: a step of 1, 2 or 5 times a power of ten, at most nine lines, the scale ending on one
  const mag = 10 ** Math.floor(Math.log10(max / 9));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((x) => x >= max / 9);
  const top = Math.ceil(max / step) * step;
  const sw = (style) => `<span class="viz-swatch viz-swatch--${style}" aria-hidden="true"></span>`;
  const row = (b) => {
    const r = barRow(ctx, v, b);
    const style = b.style || "budgeted";
    const segs = (b.parts || [{ ref: b.ref }])
      .map(
        (x) =>
          `<span class="viz-seg viz-seg--${x.style || style}" style="flex:${Number(rowOf(ctx, v, x.ref, x.column ?? b.column).value)}"></span>`,
      )
      .join("");
    return (
      `<tr class="viz-row viz-row--${style}" style="--size:${(Number(r.value) / top).toFixed(4)}">` +
      `<th scope="row"><span class="viz-name">${esc(b.label).replace(/(\d)-(\d)/g, "$1\u2011$2")}</span></th><td>${b.ref ? `<span class="viz-value">${esc(barMoney(r))}</span>` : ""}` +
      `<span class="viz-track" aria-hidden="true"><span class="viz-bar${b.parts ? " viz-stack" : ""}">${segs}</span></span>` +
      (b.parts // hatched and dotted parts have no label of their own, so they're named here
        ? `<ul class="viz-parts">${b.parts.map((x) => `<li>${sw(x.style || style)}<span>${esc(x.label)}: ${esc(money(rowOf(ctx, v, x.ref, x.column ?? b.column)))}</span></li>`).join("")}</ul>`
        : "") +
      `</td></tr>`
    );
  };
  const list =
    `<ul class="viz-fn">${v.bars.map((b) => `<li><span class="viz-fn-bar">${esc(b.label)}${b.ref ? `: ${esc(money(rowOf(ctx, v, b.ref, b.column)))}` : ""}.</span>${b.parts ? ` Parts: ${b.parts.map((x) => `${esc(x.label)}, ${esc(money(rowOf(ctx, v, x.ref, x.column ?? b.column)))}`).join("; ")}.` : ""}${b.note ? ` ${vizLinks(ctx, esc(fill(ctx, v, b.note)))}` : ""}</li>`).join("")}</ul>` +
    (v.notes?.length
      ? `<ul class="viz-notes">${v.notes.map((n) => `<li>${vizLinks(ctx, esc(fill(ctx, v, n)))}</li>`).join("")}</ul>`
      : "");
  return (
    `<p class="viz-sub">${v.subtitle ? `${esc(v.subtitle)} ` : ""}Gridlines every ${esc(barMoney({ value: String(step), unit: v.unit }, true))}, from ${v.unit === "%" ? "0%" : "$0"}.</p>` +
    `<table class="viz-bars" style="--step:${(step / top).toFixed(4)}"><caption class="vh">${esc(v.title)}</caption><thead class="vh"><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead>` +
    `<tbody>${v.bars.map(row).join("")}</tbody></table>` +
    (here
      ? `<h3 class="viz-notes-title">Notes and text version</h3>${list}`
      : `<details class="viz-fns"><summary>Notes and text version</summary>${list}</details>`)
  ); // the rows' sources are listed on the chart's own page, under Sources
}
