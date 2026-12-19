// pattern: functional core
// The bars visual.

import { escapeHtml } from "../../../assets/html.js";
import { computeNiceScale, formatAmount, formatMoney } from "../format.js";
import { formatRefs, getBarRow, getRow, renderNotesBlock, renderVizLinks } from "./rows.js";

// Bars as a table drawn with our own CSS, from $0 (adr/20261202-2144-simpler-bar-charts.md). Each label says what kind of
// figure its bar is, so colour is never the only cue. Under it, one section is both the notes and the text version:
// each bar's label, value and note (a stacked bar's parts are listed under it), then the chart's notes; collapsed where the chart is embedded, open on its own page.
export function renderBars(ctx, v, here) {
  const { step, top } = computeNiceScale(
    v.bars.map((b) => Number(getBarRow(ctx, v, b).value)),
    9,
    `analysis/visuals/${v.id}.json`,
  );
  const swatch = (style) => `<span class="viz-swatch viz-swatch--${style}" aria-hidden="true"></span>`;
  const row = (b) => {
    const r = getBarRow(ctx, v, b);
    const style = b.style || "budgeted";
    const segs = (b.parts || [{ ref: b.ref }])
      .map(
        (x) =>
          `<span class="viz-seg viz-seg--${x.style || style}" style="flex:${Number(getRow(ctx, v, x.ref, x.column ?? b.column).value)}"></span>`,
      )
      .join("");
    return (
      `<tr class="viz-row viz-row--${style}" style="--size:${(Number(r.value) / top).toFixed(4)}">` +
      `<th scope="row"><span class="viz-name">${escapeHtml(b.label).replace(/(\d)-(\d)/g, "$1\u2011$2")}</span></th><td>${b.ref ? `<span class="viz-value">${escapeHtml(formatAmount(r.value, r.unit, "bar"))}</span>` : ""}` +
      `<span class="viz-track" aria-hidden="true"><span class="viz-bar${b.parts ? " viz-stack" : ""}">${segs}</span></span>` +
      (b.parts // hatched and dotted parts have no label of their own, so they're named here
        ? `<ul class="viz-parts">${b.parts.map((x) => `<li>${swatch(x.style || style)}<span>${escapeHtml(x.label)}: ${escapeHtml(formatMoney(getRow(ctx, v, x.ref, x.column ?? b.column)))}</span></li>`).join("")}</ul>`
        : "") +
      `</td></tr>`
    );
  };
  const list =
    `<ul class="viz-fn">${v.bars.map((b) => `<li><span class="viz-fn-bar">${escapeHtml(b.label)}${b.ref ? `: ${escapeHtml(formatMoney(getRow(ctx, v, b.ref, b.column)))}` : ""}.</span>${b.parts ? ` Parts: ${b.parts.map((x) => `${escapeHtml(x.label)}, ${escapeHtml(formatMoney(getRow(ctx, v, x.ref, x.column ?? b.column)))}`).join("; ")}.` : ""}${b.note ? ` ${renderVizLinks(ctx, escapeHtml(formatRefs(ctx, v, b.note)))}` : ""}</li>`).join("")}</ul>` +
    (v.notes?.length
      ? `<ul class="viz-notes">${v.notes.map((n) => `<li>${renderVizLinks(ctx, escapeHtml(formatRefs(ctx, v, n)))}</li>`).join("")}</ul>`
      : "");
  return (
    `<p class="viz-sub">${v.subtitle ? `${escapeHtml(v.subtitle)} ` : ""}Gridlines every ${escapeHtml(formatAmount(step, v.unit, "step"))}, from ${v.unit === "%" ? "0%" : "$0"}.</p>` +
    `<table class="viz-bars" style="--step:${(step / top).toFixed(4)}"><caption class="vh">${escapeHtml(v.title)}</caption><thead class="vh"><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead>` +
    `<tbody>${v.bars.map(row).join("")}</tbody></table>` +
    renderNotesBlock(here, "Notes and text version", list)
  ); // the rows' sources are listed on the chart's own page, under Sources
}
