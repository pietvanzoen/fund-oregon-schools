// pattern: functional core
// What the visual renderers share: row lookups, filled text, figures and flow/condition helpers.

import { escapeHtml } from "../../../assets/html.js";
import { formatMoney, formatThousands, TAG_RE, toPlainText } from "../format.js";

export const DIAGRAMS = new Set(["flow", "steps", "conditions"]); // the rest are charts
// Half a unit of a figure's last digit ("9.9" -> 0.05): how far a rounded figure can be from the one it rounds
export function computeHalfUnit(value) {
  return 0.5 / 10 ** (String(value).split(".")[1] || "").length;
}

// A row a visual points to: its value (as the row writes it, keeping its precision), unit, kind and citation.
// A bar may name its own `column` (adr/20261204-1511-per-bar-column.md); otherwise the visual's is used
export function getRow(ctx, v, ref, column = v.column) {
  const der = ref.startsWith("derived/");
  const r = der ? ctx.derived[ref.slice(8)] : ctx.dataRows[ref];
  if (!r) throw new Error(`analysis/visuals/${v.id}.json: no row ${ref}`);
  const col = der ? "value" : column;
  // a missing column or a figure such as "~9.9" would draw a bar of size NaN with no error
  if (!String(r[col] ?? "").trim() || !Number.isFinite(Number(r[col])))
    throw new Error(`analysis/visuals/${v.id}.json: ${ref}: ${col} "${r[col]}" isn't a number`);
  return der
    ? { value: r.value, unit: r.unit, kind: r.kind, cite: `[DER:${ref.slice(8)}]` }
    : { value: r[column], unit: r.unit || v.unit, cite: r.source }; // a steps visual's rows carry their own unit
}
// A bar's row: the row its `ref` points to, or, for a stacked bar with no `ref`, the sum of its parts' rows, used only to size the bar and never shown (adr/20261204-0600-stacked-bar-parts.md)
export function getBarRow(ctx, v, b) {
  if (b.ref) return getRow(ctx, v, b.ref, b.column);
  const vals = b.parts.map((x) => getRow(ctx, v, x.ref, x.column ?? b.column).value);
  const dec = Math.max(...vals.map((x) => (String(x).split(".")[1] || "").length));
  return { value: vals.reduce((a, x) => a + Number(x), 0).toFixed(dec), unit: v.unit };
}

// A Markdown link in a visual's text, [text](topics/<file>.md#anchor), as a link to that file's page. The visual is
// spliced into a page as HTML, so Page.render's own link handling doesn't reach it
export function renderVizLinks(ctx, s) {
  return s.replace(/\[([^\]]+)\]\(([\w./-]+\.md)(#[\w-]+)?\)/g, (_, text, ref, hash = "") => {
    if (!ctx.FILE_ENTITY[ref]) throw new Error(`a visual links to ${ref}, which has no page`);
    return `<a href="${ctx.entities[ctx.FILE_ENTITY[ref]].url}${hash}">${text}</a>`;
  });
}
const REF_RE = /\{((?:data|derived)\/[^}]+)\}/g;
// {data/...} and {derived/...} in a visual's text, filled from the rows so the file holds no numbers
export function formatRefs(ctx, v, text) {
  return (text || "").replace(REF_RE, (_, ref) => {
    const [row, column] = ref.split(":"); // {data/<file>/<id>:<column>} reads that column
    return formatMoney(getRow(ctx, v, row, column));
  });
}
// A steps visual's figure (adr/20261205-0547-worked-example-steps-from-data-rows.md): {ref:column|spec} in its text, in
// the row's own unit. The spec rounds to that many decimals (|0), shows dollars as millions (|M2) or drops the unit (|#);
// a negative figure gets a minus sign before the $ (−$41.75)
const STEP_REF = /\{((?:data|derived)\/[^}|:]+)(?::([\w-]+))?(?:\|([^}]*))?\}/g;
export function formatFigure(r, spec = "") {
  const m = spec.match(/^([M#]?)(\d?)$/);
  if (!m) throw new Error(`bad display spec |${spec}`);
  const [, mode, d] = m;
  const n = Number(r.value);
  const abs =
    mode === "M" ? (Math.abs(n) / 1e6).toFixed(d || 2) : d ? Math.abs(n).toFixed(d) : String(r.value).replace(/^-/, "");
  const s = `${n < 0 && Number(abs.replace(/,/g, "")) ? "−" : ""}${r.unit?.startsWith("$") || mode === "M" ? "$" : ""}${formatThousands(abs)}`;
  if (mode === "M" || r.unit === "$M") return `${s} million`;
  if (mode === "#" || !r.unit || r.unit === "$") return s;
  return r.unit === "%" ? `${s}%` : `${s} ${r.unit}`;
}
export function findStepRefs(text) {
  return [...(text || "").matchAll(STEP_REF)];
}
export function formatStepRefs(ctx, v, text) {
  return (text || "").replace(STEP_REF, (_, ref, column, spec) =>
    formatFigure(getRow(ctx, v, ref, column || "value"), spec),
  );
}
// Every text in a step, and the rows its bar points to
export function getStepTexts(st) {
  return [
    ...st.equation,
    ...st.rows.flatMap((r) => [r.label, ...(r.cells || [])]),
    ...(st.notes || []),
    st.bar?.label || "",
  ];
}
// A flow's groups (containers) and boxes, in reading order: rows top to bottom, groups left to right
export function getFlowGroups(v) {
  return (v.rows || []).flatMap((r) => r.groups);
}
export function getFlowBoxes(v) {
  return getFlowGroups(v).flatMap((g) => g.boxes);
}
// A conditions visual's boxes (adr/20261212-0739-conditions-visuals.md) and the rows its seat grids read
export function getConditionBoxes(v) {
  return (v.kind === "conditions" ? v.groups : []).flatMap((g) => g.boxes);
}
export function getSeatRows(ctx, v, b) {
  return b.seats ? [b.seats.total, b.seats.needed].map((ref) => getRow(ctx, v, ref, "members")) : [];
}
export function findTags(s) {
  return s.match(TAG_RE) || [];
}

// A flow's text version, generated from the same file so it can't disagree with the picture
export function renderVisualText(ctx, v) {
  const li = (items) => `<ul>${items.map((t) => `<li>${t}</li>`).join("")}</ul>`;
  if (v.kind === "conditions") {
    const open = (x) => (x.open ? ` (not yet confirmed: ${escapeHtml(x.open)})` : "");
    const box = (b) =>
      `${escapeHtml(b.label)}${b.seats ? ` (${escapeHtml(formatSeatLine(computeSeats(ctx, v, b)))})` : ""}${open(b)}` +
      (b.items ? `. One of: ${b.items.map((i) => escapeHtml(i.label) + open(i)).join("; ")}` : "") +
      (b.note ? `. ${escapeHtml(b.note.label)}` : "");
    return li([
      ...v.groups.map((g) => `${g.mode === "all" ? "All of these" : "At least one of these"}:${li(g.boxes.map(box))}`),
      ...(v.result ? [`Result: ${escapeHtml(v.result.label)}${open(v.result)}`] : []),
    ]);
  }
  const notes = v.notes?.length
    ? `<p>Notes:</p>${li(v.notes.map((n) => escapeHtml(toPlainText(formatRefs(ctx, v, n)))))}`
    : "";
  const box = Object.fromEntries(getFlowBoxes(v).map((b) => [b.id, b]));
  return (
    li(
      getFlowGroups(v).map(
        (g) =>
          `<strong>${escapeHtml(g.name)}</strong>` +
          li(
            g.boxes.map((b) => {
              const to = v.arrows
                .filter((a) => a.from === b.id)
                .map(
                  (a) =>
                    `to ${escapeHtml(box[a.to].label)}: ${escapeHtml(a.label)}${a.open ? ` (${escapeHtml(a.open)})` : ""}`,
                );
              return `${escapeHtml(b.label)}${b.open ? ` (not yet confirmed: ${escapeHtml(b.open)})` : ""}${to.length ? li(to) : ""}`;
            }),
          ),
      ),
    ) + notes
  );
}

export function getLineRows(ctx, v, s) {
  return s.points.map((ref) => (ref ? getRow(ctx, v, ref, s.column) : null));
}

export function computeSeats(ctx, v, b) {
  const [total, needed] = getSeatRows(ctx, v, b).map((r) => Number(r.value));
  return { total, needed, chamber: ctx.dataRows[b.seats.total].chamber };
}
export function formatSeatLine(s) {
  return `${s.needed} of ${s.total} members, if every seat is filled`;
}
// A visual's notes: a heading on its own page, a disclosure when embedded in another page
export function renderNotesBlock(here, title, html) {
  return here
    ? `<h3 class="viz-notes-title">${title}</h3>${html}`
    : `<details class="viz-fns"><summary>${title}</summary>${html}</details>`;
}
