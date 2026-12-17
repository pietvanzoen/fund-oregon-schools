// pattern: functional core
// The pie visual.

import { esc } from "../../../assets/html.js";
import { plainNum } from "../format.js";
import { fill, halfUnit, notesBlock, rowOf, vizLinks } from "./rows.js";

// A two-ring pie drawn with conic-gradient (adr/20261204-1509-pie-charts-with-our-own-css.md): groups inside (state and
// local), their slices outside. The picture is aria-hidden; the list beside it names every group and slice with its
// value, so it is both the key and the text version, and colour is never the only cue. Notes sit under it, collapsed
// where the chart is embedded
const PIE = [
  ["var(--deep)", "var(--blue)", "var(--pie-blue-3)", "var(--pie-blue-4)", "var(--pie-blue-5)"],
  ["var(--muted)", "var(--pie-slate-2)", "var(--pie-slate-3)", "var(--pie-slate-4)", "var(--pie-slate-5)"],
];
const PIE_INNER = ["var(--pie-blue-in)", "var(--pie-slate-in)"];
export function pieHtml(ctx, v, here) {
  const file = `analysis/visuals/${v.id}.json`;
  const val = (ref) => Number(rowOf(ctx, v, ref).value);
  // a group's slices add up to it within rounding (as make check allows: half a unit of the group's last digit for
  // each figure), so scaling each ring to its own sum below only closes a rounding gap
  for (const g of v.groups) {
    const sum = g.slices.reduce((a, x) => a + val(x.ref), 0);
    const tol = (g.slices.length + 1) * halfUnit(rowOf(ctx, v, g.ref).value);
    if (Math.abs(sum - val(g.ref)) > tol + 1e-9)
      throw new Error(`${file}: group ${g.ref}: its slices add up to ${sum}, not ${val(g.ref)}`);
  }
  const ring = (items) => {
    const sum = items.reduce((a, x) => a + x.n, 0);
    if (!(sum > 0)) throw new Error(`${file}: a ring adds up to ${sum}`);
    let at = 0;
    return items.map((x) => {
      const from = (at / sum) * 360;
      at += x.n;
      return { ...x, from, to: (at / sum) * 360 };
    });
  };
  // a white gap of up to 0.4deg at each edge, smaller on a slice too thin to keep its colour otherwise
  const gradient = (segs) =>
    `conic-gradient(${segs
      .map((x) => {
        const g = Math.min(0.4, (x.to - x.from) / 4);
        return `var(--white) ${x.from.toFixed(2)}deg ${(x.from + g).toFixed(2)}deg, ${x.col} 0 ${(x.to - g).toFixed(2)}deg, var(--white) 0 ${x.to.toFixed(2)}deg`;
      })
      .join(", ")})`;
  const outer = ring(v.groups.flatMap((g, i) => g.slices.map((x, j) => ({ n: val(x.ref), col: PIE[i][j] }))));
  const inner = ring(v.groups.map((g, i) => ({ n: val(g.ref), col: PIE_INNER[i], label: g.label })));
  const tag = (x) => {
    const a = (((x.from + x.to) / 2) * Math.PI) / 180;
    return `<span class="viz-pie-tag" style="left:${(50 + 15 * Math.sin(a)).toFixed(1)}%;top:${(50 - 15 * Math.cos(a)).toFixed(1)}%">${esc(x.label)}</span>`;
  };
  const sw = (col) => `<span class="viz-swatch" style="background:${col}" aria-hidden="true"></span>`;
  // a table: name, amount in the chart's unit (named once, in the header), share. A share is our derived row; under 0.1%
  // it would print as 0.0%, so it shows as <0.1%
  const num = (ref) => plainNum(rowOf(ctx, v, ref).value);
  const pct = (x) => {
    if (!x.share) return "";
    const n = Number(rowOf(ctx, v, x.share).value);
    return n || !val(x.ref ?? x) ? `${n}%` : "&lt;0.1%";
  };
  const shared = v.groups.some((g) => g.share || g.slices.some((x) => x.share));
  const row = (cls, col, label, x) =>
    `<tr class="${cls}"><th scope="row"><span class="viz-pie-name">${col ? sw(col) : ""}<span>${esc(label)}</span></span></th>` +
    `<td>${num(x.ref ?? x)}</td>${shared ? `<td>${pct(x)}</td>` : ""}</tr>`;
  const key =
    `<div class="viz-pie-key"><table class="viz-pie-table"><thead><tr><th scope="col">Source</th>` +
    `<th scope="col">$ ${esc(v.unit)}</th>${shared ? `<th scope="col">Share</th>` : ""}</tr></thead>` +
    v.groups
      .map(
        (g, i) =>
          `<tbody>${row("viz-pie-group", PIE_INNER[i], g.label, g)}` +
          `${g.slices.map((x, j) => row("viz-pie-slice", PIE[i][j], x.label, x)).join("")}</tbody>`,
      )
      .join("") +
    (v.total ? `<tfoot>${row("viz-pie-total", "", "Total", v.total)}</tfoot>` : "") +
    `</table>${shared ? `<p class="viz-pie-note">Shares of the total are our calculation.</p>` : ""}</div>`;
  const notes = v.notes?.length
    ? `<ul class="viz-notes">${v.notes.map((n) => `<li>${vizLinks(ctx, esc(fill(ctx, v, n)))}</li>`).join("")}</ul>`
    : "";
  return (
    (v.subtitle ? `<p class="viz-sub">${esc(v.subtitle)}</p>` : "") +
    `<div class="viz-pie-wrap"><div class="viz-pie-disc" aria-hidden="true" style="background:${gradient(outer)}">` +
    `<div class="viz-pie-in" style="background:${gradient(inner)}"></div>${inner.map(tag).join("")}</div>${key}</div>` +
    (notes && notesBlock(here, "Notes", notes))
  );
}
