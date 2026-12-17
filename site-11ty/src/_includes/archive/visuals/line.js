// pattern: functional core
// The line visual.

import { esc } from "../../../assets/html.js";
import { barMoney, money, plainNum } from "../format.js";
import { fill, lineRows, notesBlock, vizLinks } from "./rows.js";

// Lines over time (adr/20261205-1430-line-charts.md): one SVG stretched to the plot with strokes that keep their width;
// dots, value labels and x labels are HTML placed by percentage, so text keeps its size on a phone. Each line is named at
// its end with its last value and shows its first value at its start; a dash pattern is the second cue, colour the third.
// A null point is a gap: the line breaks. Hovering a dot shows its value where the chart is wide enough to aim at one.
// Under the plot, one section is the text version (a table of every value) and the notes
const LINE_H = 240; // the plot's height in px, at every width

export function lineHtml(ctx, v, here) {
  const n = v.x.length;
  const rows = v.series.map((s) => lineRows(ctx, v, s));
  const cols = v.table_columns || []; // listed in the table only, not drawn (#301)
  const colRows = cols.map((s) => lineRows(ctx, v, s));
  const max = Math.max(
    ...rows
      .flat()
      .filter(Boolean)
      .map((r) => Number(r.value)),
  );
  // gridlines: a step of 1, 2 or 5 times a power of ten, at most six lines, the scale ending on one
  const mag = 10 ** Math.floor(Math.log10(max / 5));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((x) => x >= max / 5);
  const top = Math.ceil(max / step) * step;
  const X = (i) => (n === 1 ? 0 : (i / (n - 1)) * 100);
  const Y = (r) => (1 - Number(r.value) / top) * 100;
  const xLabel = (x) => esc(x).replace(/(\d)-(\d)/g, "$1‑$2");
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
              `<span class="viz-line-tip">${esc(v.series[j].label)}, ${xLabel(v.x[i])}: ${esc(barMoney(r))}</span></span>`
            : "",
        )
        .join(""),
    )
    .join("");
  // Labels pushed apart so none overlap. The plot has a fixed height, so positions are in px; a label's height is
  // estimated from its words (about 12 characters fit a line of the end column) plus a line for its value
  const spread = (items, gap) => {
    items.sort((a, b) => a.y - b.y);
    const d = (a, b) => gap ?? (a.h + b.h) / 2 + 4;
    for (let i = 1; i < items.length; i++)
      items[i].y = Math.max(items[i].y, items[i - 1].y + d(items[i - 1], items[i]));
    for (let i = items.length - 1; i >= 0; i--)
      items[i].y = Math.min(items[i].y, i === items.length - 1 ? LINE_H : items[i + 1].y - d(items[i], items[i + 1]));
    return items;
  };
  const wrapped = (t) => {
    let lines = 1;
    let len = 0;
    for (const w of t.split(" ")) {
      if (len && len + w.length >= 12) [lines, len] = [lines + 1, 0];
      len += w.length + 1;
    }
    return lines;
  };
  const ends = rows.map((rs) => rs.findLastIndex(Boolean));
  const firsts = rows.map((rs) => rs.findIndex(Boolean));
  const endLabels = spread(
    rows.map((rs, j) => ({ j, y: (Y(rs[ends[j]]) / 100) * LINE_H, h: (wrapped(v.series[j].label) + 1) * 16 })),
  )
    .map(
      ({ j, y }) =>
        `<span class="viz-line-end" style="top:${y.toFixed(0)}px"><span class="viz-line-key viz-line-s${j + 1}"></span>` +
        `<span><b>${esc(v.series[j].label)}</b><br><span class="viz-line-v">${esc(barMoney(rows[j][ends[j]]))}</span></span></span>`,
    )
    .join("");
  // on a phone the names go in a key under the plot instead, so the plot gets the full width; each
  // last value names its year, since it no longer sits at its line's end
  const legend = rows
    .map(
      (rs, j) =>
        `<span class="viz-line-item"><span class="viz-line-key viz-line-s${j + 1}"></span>` +
        `<span><b>${esc(v.series[j].label)}</b> <span class="viz-line-v">${esc(barMoney(rs[ends[j]]))} in ${xLabel(v.x[ends[j]])}</span></span></span>`,
    )
    .join("");
  // a first value sits about 6-22px above its point; it's left out where it would cover another line's first point
  const firstY = (j) => (Y(rows[j][firsts[j]]) / 100) * LINE_H;
  const startLabels = spread(
    rows.map((_, j) => ({ j, y: firstY(j) })),
    17,
  )
    .filter(
      ({ j, y }) => !rows.some((_, k) => k !== j && firsts[k] === firsts[j] && firstY(k) > y - 26 && firstY(k) < y - 2),
    )
    .map(
      ({ j, y }) =>
        `<span class="viz-line-start" style="top:${y.toFixed(0)}px;left:${X(firsts[j]).toFixed(2)}%">${esc(barMoney(rows[j][firsts[j]]))}</span>`,
    )
    .join("");
  // x labels: at most about 11 at any width (every stride-th, none crowding
  // the first or last, which sit flush with the plot's edges); first, last and up to two
  // between at article width; first and last on a phone. Every point keeps its tick
  const stride = Math.ceil((n - 1) / 12);
  const every = stride * Math.ceil((n - 1) / 3 / stride);
  const xs = v.x
    .map((x, i) => {
      const cls =
        i === 0
          ? " viz-line-x-first"
          : i === n - 1
            ? " viz-line-x-last"
            : i % stride || i < stride * 1.5 || n - 1 - i < stride * 1.5
              ? " viz-line-x-tick"
              : i % every
                ? " viz-line-x-minor"
                : "";
      return `<span class="viz-line-x${cls}" style="left:${X(i).toFixed(2)}%">${xLabel(x)}</span>`;
    })
    .join("");
  // the unit is named once, above the table, so the columns fit a phone; whole dollars keep their $ and commas
  const named = rows.flat().find(Boolean).unit !== "$";
  const unitWords = (u) => ({ $M: "$ million", $B: "$ billion", "%": "percent" })[u] ?? `$ ${u}`;
  // the last drawn column keeps space before the line that starts the grouped columns
  const gl = (j) => (v.table_group && j === rows.length - 1 ? ' class="viz-line-gl"' : "");
  const cell = (r) => (named ? plainNum(r.value) : money(r));
  const table =
    (named ? `<p class="viz-pie-note">Figures in ${esc(unitWords(rows.flat().find(Boolean).unit))}.</p>` : "") +
    (cols.length
      ? `<p class="viz-pie-note">The columns after ${esc(v.series.at(-1).label)} are in this table only, not drawn.</p>`
      : "") +
    // a wide table scrolls sideways; the region can take focus so a keyboard can scroll it
    `<section class="viz-line-scroll" aria-label="${esc(v.title)}: table" tabindex="0"><table class="viz-line-table"><caption class="vh">${esc(v.title)}</caption>` +
    // an optional label over the table columns, saying what they have in common (#301)
    (v.table_group
      ? `<colgroup span="${v.series.length + 1}"></colgroup><colgroup span="${cols.length}"></colgroup><thead>` +
        `<tr><td colspan="${v.series.length + 1}"></td><th scope="colgroup"${cols.length > 1 ? ` colspan="${cols.length}"` : ""}>${esc(v.table_group)}</th></tr>`
      : "<thead>") +
    `<tr><th scope="col">${esc(v.x_label)}</th>` +
    `${[...v.series, ...cols].map((s, j) => `<th scope="col"${gl(j)}>${esc(s.label)}</th>`).join("")}</tr></thead><tbody>` +
    v.x
      .map(
        (x, i) =>
          `<tr><th scope="row">${esc(x)}</th>${[...rows, ...colRows].map((rs, j) => `<td${gl(j)}>${rs[i] ? esc(cell(rs[i])) : "no figure"}</td>`).join("")}</tr>`,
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
            `<span class="viz-line-ev${m.at > 60 ? " viz-line-ev--r" : ""}" style="left:${m.at.toFixed(2)}%;top:${m.k * MARK_H}px">${esc(m.label)}</span>`,
        )
        .join("")}</div>`
    : "";
  const markLines = marks.map((m) => `<span class="viz-line-evline" style="left:${m.at.toFixed(2)}%"></span>`).join("");
  const notes = [
    ...marks.map((m) => `Marker at ${xLabel(m.x)}, ${esc(m.label)}: ${vizLinks(ctx, esc(fill(ctx, v, m.note)))}`),
    ...[...v.series, ...cols]
      .filter((s) => s.gap)
      .map((s) => `${esc(s.label)}: ${vizLinks(ctx, esc(fill(ctx, v, s.gap)))}`),
    ...(v.notes || []).map((t) => vizLinks(ctx, esc(fill(ctx, v, t)))),
  ];
  const list = table + (notes.length ? `<ul class="viz-notes">${notes.map((t) => `<li>${t}</li>`).join("")}</ul>` : "");
  return (
    `<p class="viz-sub">${v.subtitle ? `${esc(v.subtitle)} ` : ""}Gridlines every ${esc(barMoney({ value: String(step), unit: v.unit }, true))}, from ${v.unit === "%" ? "0%" : "$0"}.</p>` +
    `<div class="viz-line-wrap">${markRow}<div class="viz-line-plot" style="height:${LINE_H}px">${grid}${markLines}` +
    `<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">${paths}</svg>` +
    `<div class="viz-line-marks" aria-hidden="true">${dots}${startLabels}</div><div class="viz-line-ends" aria-hidden="true">${endLabels}</div></div>` +
    `<div class="viz-line-xs" aria-hidden="true">${xs}</div><div class="viz-line-legend" aria-hidden="true">${legend}</div></div>` +
    notesBlock(here, "Notes and text version", list)
  );
}
