// pattern: functional core
// The line visual.

import { escapeHtml } from "../../../assets/html.js";
import { computeNiceScale, formatAmount, formatMoney, formatPlainNumber } from "../format.js";
import { computeLineLabels, getTickClass } from "./layout.js";
import { formatRefs, getLineRows, renderNotesBlock, renderVizLinks } from "./rows.js";

// Lines over time (adr/20261205-1430-line-charts.md): one SVG stretched to the plot with strokes that keep their width;
// dots, value labels and x labels are HTML placed by percentage, so text keeps its size on a phone. Each line is named at
// its end with its last value and shows its first value at its start; a dash pattern is the second cue, colour the third.
// A null point is a gap: the line breaks. Hovering a dot shows its value where the chart is wide enough to aim at one.
// Under the plot, one section is the text version (a table of every value) and the notes
const LINE_H = 240; // the plot's height in px, at every width

export function renderLine(ctx, v, here) {
  const n = v.x.length;
  const rows = v.series.map((s) => getLineRows(ctx, v, s));
  const cols = v.table_columns || []; // listed in the table only, not drawn (#301)
  const colRows = cols.map((s) => getLineRows(ctx, v, s));
  const { step, top } = computeNiceScale(
    rows
      .flat()
      .filter(Boolean)
      .map((r) => Number(r.value)),
    5,
    `analysis/visuals/${v.id}.json`,
  );
  const X = (i) => (n === 1 ? 0 : (i / (n - 1)) * 100);
  const Y = (r) => (1 - Number(r.value) / top) * 100;
  const xLabel = (x) => escapeHtml(x).replace(/(\d)-(\d)/g, "$1‑$2");
  const grid = Array.from(
    { length: Math.round(top / step) + 1 },
    (_, k) => `<span class="viz-line-grid" style="top:${(100 - (k * step * 100) / top).toFixed(2)}%"></span>`,
  ).join("");
  const paths = rows
    .map((rs, j) => {
      let pen = false;
      const d = rs
        .map((r, i) => {
          const seg = r ? `${pen ? "L" : "M"}${(X(i) * 10).toFixed(1)} ${(Y(r) * 10).toFixed(1)}` : "";
          pen = Boolean(r);
          return seg;
        })
        .join("");
      return `<path class="viz-line-s${j + 1}" d="${d}"/>`;
    })
    .join("");
  // a dot's value opens left in the right third and below in the top quarter, so it stays inside the chart
  const dots = rows
    .map((rs, j) =>
      rs
        .map((r, i) =>
          r
            ? `<span class="viz-line-dot viz-line-s${j + 1}${X(i) > 66 ? " viz-line-dot--r" : ""}${Y(r) < 25 ? " viz-line-dot--low" : ""}" style="left:${X(i).toFixed(2)}%;top:${Y(r).toFixed(2)}%">` +
              `<span class="viz-line-tip">${escapeHtml(v.series[j].label)}, ${xLabel(v.x[i])}: ${escapeHtml(formatAmount(r.value, r.unit, "bar"))}</span></span>`
            : "",
        )
        .join(""),
    )
    .join("");
  const ys = rows.map((rs) => rs.map((r) => (r ? Y(r) : null)));
  const labels = computeLineLabels(
    ys,
    v.series.map((s) => s.label),
    LINE_H,
  );
  const ends = Object.fromEntries(labels.ends.map(({ j, i }) => [j, i])); // each series' last point
  const endLabels = labels.ends
    .map(
      ({ j, i, y }) =>
        `<span class="viz-line-end" style="top:${y.toFixed(0)}px"><span class="viz-line-key viz-line-s${j + 1}"></span>` +
        `<span><b>${escapeHtml(v.series[j].label)}</b><br><span class="viz-line-v">${escapeHtml(formatAmount(rows[j][i].value, rows[j][i].unit, "bar"))}</span></span></span>`,
    )
    .join("");
  // on a phone the names go in a key under the plot instead, so the plot gets the full width; each
  // last value names its year, since it no longer sits at its line's end
  const legend = rows
    .map(
      (rs, j) =>
        `<span class="viz-line-item"><span class="viz-line-key viz-line-s${j + 1}"></span>` +
        `<span><b>${escapeHtml(v.series[j].label)}</b> <span class="viz-line-v">${escapeHtml(formatAmount(rs[ends[j]].value, rs[ends[j]].unit, "bar"))} in ${xLabel(v.x[ends[j]])}</span></span></span>`,
    )
    .join("");
  const startLabels = labels.starts
    .map(
      ({ j, i, y }) =>
        `<span class="viz-line-start" style="top:${y.toFixed(0)}px;left:${X(i).toFixed(2)}%">${escapeHtml(formatAmount(rows[j][i].value, rows[j][i].unit, "bar"))}</span>`,
    )
    .join("");
  const xs = v.x
    .map((x, i) => {
      const t = getTickClass(i, n);
      return `<span class="viz-line-x${t ? ` viz-line-x-${t}` : ""}" style="left:${X(i).toFixed(2)}%">${xLabel(x)}</span>`;
    })
    .join("");
  // the unit is named once, above the table, so the columns fit a phone; whole dollars keep their $ and commas
  const named = rows.flat().find(Boolean).unit !== "$";
  const unitWords = (u) => ({ $M: "$ million", $B: "$ billion", "%": "percent" })[u] ?? `$ ${u}`;
  // the last drawn column keeps space before the line that starts the grouped columns
  const gl = (j) => (v.table_group && j === rows.length - 1 ? ' class="viz-line-gl"' : "");
  const cell = (r) => (named ? formatPlainNumber(r.value) : formatMoney(r));
  const table =
    (named ? `<p class="viz-pie-note">Figures in ${escapeHtml(unitWords(rows.flat().find(Boolean).unit))}.</p>` : "") +
    (cols.length
      ? `<p class="viz-pie-note">The columns after ${escapeHtml(v.series.at(-1).label)} are in this table only, not drawn.</p>`
      : "") +
    // a wide table scrolls sideways; the region can take focus so a keyboard can scroll it
    `<section class="viz-line-scroll" aria-label="${escapeHtml(v.title)}: table" tabindex="0"><table class="viz-line-table"><caption class="vh">${escapeHtml(v.title)}</caption>` +
    // an optional label over the table columns, saying what they have in common (#301)
    (v.table_group
      ? `<colgroup span="${v.series.length + 1}"></colgroup><colgroup span="${cols.length}"></colgroup><thead>` +
        `<tr><td colspan="${v.series.length + 1}"></td><th scope="colgroup"${cols.length > 1 ? ` colspan="${cols.length}"` : ""}>${escapeHtml(v.table_group)}</th></tr>`
      : "<thead>") +
    `<tr><th scope="col">${escapeHtml(v.x_label)}</th>` +
    `${[...v.series, ...cols].map((s, j) => `<th scope="col"${gl(j)}>${escapeHtml(s.label)}</th>`).join("")}</tr></thead><tbody>` +
    v.x
      .map(
        (x, i) =>
          `<tr><th scope="row">${escapeHtml(x)}</th>${[...rows, ...colRows].map((rs, j) => `<td${gl(j)}>${rs[i] ? escapeHtml(cell(rs[i])) : "no figure"}</td>`).join("")}</tr>`,
      )
      .join("") +
    `</tbody></table></section>`;
  // Event markers (adr/20261206-2223-line-chart-event-markers.md): a dashed line at an x label, its label in a row of
  // its own above the plot so labels never cover a line or each other; the text version lists each with its note
  const marks = (v.markers || []).map((m, k) => ({ ...m, k, at: X(v.x.indexOf(m.x)) }));
  const MARK_H = 18;
  const markRow = marks.length
    ? `<div class="viz-line-evs" aria-hidden="true" style="height:${marks.length * MARK_H}px">${marks
        .map(
          (m) =>
            `<span class="viz-line-ev${m.at > 60 ? " viz-line-ev--r" : ""}" style="left:${m.at.toFixed(2)}%;top:${m.k * MARK_H}px">${escapeHtml(m.label)}</span>`,
        )
        .join("")}</div>`
    : "";
  const markLines = marks.map((m) => `<span class="viz-line-evline" style="left:${m.at.toFixed(2)}%"></span>`).join("");
  const notes = [
    ...marks.map(
      (m) =>
        `Marker at ${xLabel(m.x)}, ${escapeHtml(m.label)}: ${renderVizLinks(ctx, escapeHtml(formatRefs(ctx, v, m.note)))}`,
    ),
    ...[...v.series, ...cols]
      .filter((s) => s.gap)
      .map((s) => `${escapeHtml(s.label)}: ${renderVizLinks(ctx, escapeHtml(formatRefs(ctx, v, s.gap)))}`),
    ...(v.notes || []).map((t) => renderVizLinks(ctx, escapeHtml(formatRefs(ctx, v, t)))),
  ];
  const list = table + (notes.length ? `<ul class="viz-notes">${notes.map((t) => `<li>${t}</li>`).join("")}</ul>` : "");
  return (
    `<p class="viz-sub">${v.subtitle ? `${escapeHtml(v.subtitle)} ` : ""}Gridlines every ${escapeHtml(formatAmount(step, v.unit, "step"))}, from ${v.unit === "%" ? "0%" : "$0"}.</p>` +
    `<div class="viz-line-wrap">${markRow}<div class="viz-line-plot" style="height:${LINE_H}px">${grid}${markLines}` +
    `<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">${paths}</svg>` +
    `<div class="viz-line-marks" aria-hidden="true">${dots}${startLabels}</div><div class="viz-line-ends" aria-hidden="true">${endLabels}</div></div>` +
    `<div class="viz-line-xs" aria-hidden="true">${xs}</div><div class="viz-line-legend" aria-hidden="true">${legend}</div></div>` +
    renderNotesBlock(here, "Notes and text version", list)
  );
}
