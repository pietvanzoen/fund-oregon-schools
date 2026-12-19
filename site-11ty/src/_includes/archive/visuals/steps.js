// pattern: functional core
// The worked-example steps visual.

import { escapeHtml } from "../../../assets/html.js";
import { findStepRefs, findTags, formatFigure, formatStepRefs, getRow, renderVizLinks } from "./rows.js";

// A worked example in steps (adr/20261205-0547-worked-example-steps-from-data-rows.md): each step an equation in boxes,
// then the example district's figures as a calculation table, one labelled operation per row with the result in bold.
// Plain HTML, so it reflows on phones and screen readers read the tables; every figure is filled from a row
const STEP_OPS = new Set(["+", "−", "×", "="]);
export function renderSteps(ctx, v, here) {
  const f = (t) => renderVizLinks(ctx, escapeHtml(formatStepRefs(ctx, v, t)));
  // an operator stays on the line of the box after it when the equation wraps
  const eq = (items) =>
    `<p class="steps-eq">${items
      .map((t, i) => {
        const box = `<span class="steps-box${i === items.length - 1 ? " out" : ""}">${f(t)}</span>`;
        return STEP_OPS.has(t)
          ? null
          : STEP_OPS.has(items[i - 1])
            ? `<span class="steps-pair"><span class="steps-op">${items[i - 1]}</span> ${box}</span>`
            : box;
      })
      .filter(Boolean)
      .join(" ")}</p>`;
  const table = (st) => {
    const head = st.head || ["Step", "Amount"];
    const row = (r) =>
      `<tr${r.style ? ` class="steps-${r.style}"` : ""}><th scope="row">${f(r.label)}</th>` +
      (r.pending
        ? `<td class="steps-na" colspan="${head.length - 1}">${escapeHtml(r.pending)}</td>`
        : r.cells.map((c) => `<td>${f(c)}</td>`).join("")) +
      `</tr>`;
    return (
      `<table class="steps-table${st.head ? " steps-cols" : ""}"><thead${st.head ? "" : ' class="vh"'}><tr>` +
      head
        .map(
          (h, i) =>
            `<th scope="col">${i || !st.head ? escapeHtml(h) : `<span class="vh">${escapeHtml(h)}</span>`}</th>`,
        )
        .join("") +
      `</tr></thead><tbody>${st.rows.map(row).join("")}</tbody></table>`
    );
  };
  // the step's own citation and those of the rows its table and equation show; notes carry their own
  const src = (st) => {
    const tags = [
      ...new Set(
        [
          st.cite,
          ...[...(st.equation || []), ...st.rows.flatMap((r) => [r.label, ...(r.cells || [])])]
            .flatMap(findStepRefs)
            .map(([, ref, column]) => getRow(ctx, v, ref, column || "value").cite),
        ].flatMap(findTags),
      ),
    ];
    return `<p class="steps-src">Sources: ${tags.join(" ")}</p>`;
  };
  const bar = (b) => {
    const parts = b.parts.map((x) => ({ label: x.label, r: getRow(ctx, v, x.ref, "value") }));
    const label = escapeHtml(formatStepRefs(ctx, v, b.label));
    return (
      `<div class="steps-split"><div class="steps-bar" role="img" aria-label="${label}: ${parts.map((x) => `${escapeHtml(x.label)} ${escapeHtml(formatFigure(x.r, "M2"))}`).join(", ")}">` +
      parts
        .map(
          (x, i) =>
            `<span class="steps-seg steps-seg--${i}" style="flex:${Number(x.r.value)}">${escapeHtml(x.label)} ${escapeHtml(formatFigure(x.r, "M2").replace(" million", "M"))}</span>`,
        )
        .join("") +
      `</div><p class="steps-key">${label}</p></div>`
    );
  };
  return (
    (v.subtitle ? `<p class="viz-sub">${escapeHtml(v.subtitle)}</p>` : "") +
    `<ol class="steps">${v.steps
      .map(
        (st, i) =>
          `<li class="steps-step"><h3 class="steps-title"><span class="steps-n" aria-hidden="true">${i + 1}</span>${escapeHtml(st.title)}</h3>${eq(st.equation)}` +
          `<div class="steps-ex"><p class="steps-k">${escapeHtml(st.example)}</p>${table(st)}${(st.notes || []).map((n) => `<p class="steps-note">${f(n)}</p>`).join("")}${here ? src(st) : ""}</div>` +
          `${st.bar ? bar(st.bar) : ""}</li>`,
      )
      .join("")}</ol>` +
    (v.table // a reference table for every district, collapsed under the steps
      ? `<details class="viz-fns steps-more"><summary>${escapeHtml(v.table.summary)}</summary>${table(v.table)}${(v.table.notes || []).map((n) => `<p class="steps-note">${f(n)}</p>`).join("")}${here ? src(v.table) : ""}</details>`
      : "")
  );
}
