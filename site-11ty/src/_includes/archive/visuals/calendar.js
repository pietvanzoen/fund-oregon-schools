// pattern: functional core
// The calendar visual.

import { escapeHtml } from "../../../assets/html.js";
import { AP_MONTH, formatApMonth } from "../format.js";
import { renderNotesBlock, renderVizLinks } from "./rows.js";

// Who acts when (adr/20261215-0649-calendar-visuals.md): one lane per actor, months across, each event a data row with
// a start, an optional end and a status. A one-day event is a diamond (hollow when tentative), a span a bar (hatched and
// dashed when expected); an optional rule is a dashed line across every lane. Labels are HTML placed by percentage, and
// items that would overlap in a lane go to the next row. Below 720px of figure width the plot gives way to the list of events by date,
// which is also the text version
const STATUS = { happened: "done", "set by law": "law", tentative: "tentative", expected: "expected" };
const ROW_H = 40; // px per row of a lane
// shortcut: label widths are estimated (1.1% of the narrowest plot a character), until a label overlaps; then measure
const CHAR = 1.1;

function toUtcMs(y, m, d = 1) {
  return Date.UTC(y, m - 1, d);
}
function parseIsoParts(iso) {
  return iso.split("-").map(Number);
}
// An event's start and end in ms: the end is the end of its last day, or of its month when it gives months only
function computeSpan(r) {
  const [y, m, d] = parseIsoParts(r.start);
  const end = r.end || r.start;
  const [ey, em, ed] = parseIsoParts(end);
  return [toUtcMs(y, m, d || 1), ed ? toUtcMs(ey, em, ed + 1) : toUtcMs(ey, em + 1)];
}
// "Jan. 19", or the month alone for a month-only date: "February"
function formatShortDate(iso) {
  const [, m, d] = parseIsoParts(iso);
  return d ? `${AP_MONTH[m - 1]} ${d}` : formatApMonth(iso).split(" ")[0];
}
// "Jan. 19, 2027", "Jan. 19 to June 27, 2027", "June 2027", "April to May 2027"
export function formatCalendarDate(r) {
  const y = (iso) => iso.slice(0, 4);
  if (r.start.length === 7) {
    if (!r.end || r.end === r.start) return formatApMonth(r.start);
    return `${y(r.start) === y(r.end) ? formatShortDate(r.start) : formatApMonth(r.start)} to ${formatApMonth(r.end)}`;
  }
  if (!r.end) return `${formatShortDate(r.start)}, ${y(r.start)}`;
  return y(r.start) === y(r.end)
    ? `${formatShortDate(r.start)} to ${formatShortDate(r.end)}, ${y(r.end)}`
    : `${formatShortDate(r.start)}, ${y(r.start)} to ${formatShortDate(r.end)}, ${y(r.end)}`;
}

// An event's label and its place on the plot, in %: `lo` to `hi` is the stretch of its lane it takes up
function computePlacement(r, pct) {
  const [a, b] = computeSpan(r).map(pct);
  const solid = r.end && r.cls !== "expected";
  const text = solid ? `${r.event}, ${formatShortDate(r.start)} to ${formatShortDate(r.end)}` : r.event;
  const width = r.end || r.start.length === 7 ? b - a : 0;
  const flip = !width && a + 2 + text.length * CHAR > 100; // a label that would run off the right edge opens left
  const lo = flip ? a - 2 - text.length * CHAR : a;
  const hi = Math.max(a + width, flip ? a : a + 2 + text.length * CHAR);
  return { r, a, text, width, flip, lo, hi };
}
// Puts each stretch (in order) in the first row that is free where it starts; returns each one's row and the row count
export function computeRows(stretches) {
  const ends = []; // where each row is taken up to
  const rowOf = stretches.map(({ lo, hi }) => {
    let k = ends.findIndex((e) => e <= lo);
    if (k < 0) k = ends.push(0) - 1;
    ends[k] = hi;
    return k;
  });
  return { rowOf, rows: ends.length };
}
function renderEvent({ r, a, text, width, flip }, top) {
  if (width)
    return `<span class="cal-bar cal-${r.cls}" style="left:${a.toFixed(2)}%;width:${width.toFixed(2)}%;top:${top}px"><span>${escapeHtml(text)}</span></span>`;
  return (
    `<span class="cal-pt cal-${r.cls}${flip ? " cal-flip" : ""}" style="left:${a.toFixed(2)}%;top:${top}px">` +
    `<b></b><span>${escapeHtml(text)}<small>${escapeHtml(formatShortDate(r.start))}${r.cls === "tentative" ? ", tentative" : ""}</small></span></span>`
  );
}

export function renderCalendar(ctx, v, here) {
  const [fy, fm] = parseIsoParts(v.from);
  const [ty, tm] = parseIsoParts(v.to);
  const t0 = toUtcMs(fy, fm);
  const t1 = toUtcMs(ty, tm + 1);
  const pct = (t) => ((t - t0) / (t1 - t0)) * 100;
  const row = (ref) => {
    const r = ctx.dataRows[ref];
    if (!r) throw new Error(`analysis/visuals/${v.id}.json: no row ${ref}`);
    return { ...r, ref, cls: STATUS[r.status] };
  };
  const count = (ty - fy) * 12 + tm - fm + 1;
  const months = Array.from({ length: count }, (_, i) => [fy + Math.floor((fm - 1 + i) / 12), ((fm - 1 + i) % 12) + 1]);
  const head = months
    .map(
      ([y, m], i) =>
        `<span style="left:${pct(toUtcMs(y, m)).toFixed(2)}%">${AP_MONTH[m - 1]}${i === 0 || m === 1 ? ` ${y}` : ""}</span>`,
    )
    .join("");
  const grid = months.map(([y, m]) => `<i style="left:${pct(toUtcMs(y, m)).toFixed(2)}%"></i>`).join("");
  const rule = v.rule ? `<b class="cal-rule" style="left:${pct(computeSpan(row(v.rule))[0]).toFixed(2)}%"></b>` : "";

  const lanes = v.lanes
    .map((lane) => {
      const placed = lane.events
        .map(row)
        .sort((a, b) => computeSpan(a)[0] - computeSpan(b)[0])
        .map((r) => computePlacement(r, pct));
      const { rowOf, rows } = computeRows(placed);
      const items = placed.map((p, i) => renderEvent(p, rowOf[i] * ROW_H + 6)).join("");
      return `<div class="cal-lane"><div class="cal-name">${escapeHtml(lane.label)}</div><div class="cal-track" style="height:${rows * ROW_H + 4}px">${items}</div></div>`;
    })
    .join("");

  const all = v.lanes.flatMap((lane) => lane.events.map((ref) => ({ ...row(ref), lane: lane.label })));
  const has = new Set(all.map((r) => r.cls));
  const key = [
    (has.has("done") || has.has("law")) &&
      `<span><b class="cal-k cal-law"></b>Date set by law${has.has("done") ? ", or already happened" : ""}</span>`,
    all.some((r) => r.end && r.cls !== "expected") && `<span><i class="cal-k cal-span"></i>Period set by law</span>`,
    has.has("tentative") && `<span><b class="cal-k cal-tentative"></b>Tentative date</span>`,
    has.has("expected") && `<span><i class="cal-k cal-expected"></i>Expected time frame</span>`,
  ]
    .filter(Boolean)
    .join("");
  const said = { tentative: " (tentative date)", expected: " (expected)" };
  const list = all
    .sort((a, b) => computeSpan(a)[0] - computeSpan(b)[0] || computeSpan(a)[1] - computeSpan(b)[1])
    .map(
      (r) =>
        `<li class="cal-${r.cls}"><span class="cal-d">${escapeHtml(formatCalendarDate(r))}</span><span class="cal-w">${escapeHtml(r.lane)}</span>` +
        `<span>${escapeHtml(r.event)}${said[r.cls] || ""}${here ? ` ${r.source}` : ""}</span></li>`,
    )
    .join("");
  const notes = (v.notes || []).map((t) => `<li>${renderVizLinks(ctx, escapeHtml(t))}</li>`).join("");
  return (
    (v.subtitle ? `<p class="viz-sub">${escapeHtml(v.subtitle)}</p>` : "") +
    `<div class="cal-plot" aria-hidden="true"><div class="cal-lane cal-head"><div class="cal-name"></div><div class="cal-months">${head}</div></div>` +
    `<div class="cal-body"><div class="cal-grid">${grid}${rule}</div>${lanes}</div><p class="cal-key">${key}</p></div>` +
    `<ol class="cal-list${here ? " cal-list--open" : ""}">${list}</ol>` +
    (notes ? renderNotesBlock(here, "Notes", `<ul class="viz-notes">${notes}</ul>`) : "")
  );
}
