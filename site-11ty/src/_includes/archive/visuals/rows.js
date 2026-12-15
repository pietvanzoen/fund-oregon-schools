// What the visual renderers share: row lookups, filled text, figures and flow/condition helpers.

import { esc } from "../../../assets/html.js";
import { money, plain, thousands } from "../format.js";

export const DIAGRAMS = new Set(["flow", "steps", "conditions"]); // the rest are charts

// A row a visual points to: its value (as the row writes it, keeping its precision), unit, kind and citation.
// A bar may name its own `column` (adr/20261204-1511-per-bar-column.md); otherwise the visual's is used
export function rowOf(ctx, v, ref, column = v.column) {
  const der = ref.startsWith("derived/");
  const r = der ? ctx.derived[ref.slice(8)] : ctx.dataRows[ref];
  if (!r) throw new Error(`analysis/visuals/${v.id}.json: no row ${ref}`);
  return der
    ? { value: r.value, unit: r.unit, kind: r.kind, cite: `[DER:${ref.slice(8)}]` }
    : { value: r[column], unit: r.unit || v.unit, cite: r.source }; // a steps visual's rows carry their own unit
}
// A bar's row: the row its `ref` points to, or, for a stacked bar with no `ref`, the sum of its parts' rows, used only to size the bar and never shown (adr/20261204-0600-stacked-bar-parts.md)
export function barRow(ctx, v, b) {
  if (b.ref) return rowOf(ctx, v, b.ref, b.column);
  const vals = b.parts.map((x) => rowOf(ctx, v, x.ref, x.column ?? b.column).value);
  const dec = Math.max(...vals.map((x) => (String(x).split(".")[1] || "").length));
  return { value: vals.reduce((a, x) => a + Number(x), 0).toFixed(dec), unit: v.unit };
}

// A Markdown link in a visual's text, [text](topics/<file>.md#anchor), as a link to that file's page. The visual is
// spliced into a page as HTML, so Page.render's own link handling doesn't reach it
export const vizLinks = (ctx, s) =>
  s.replace(/\[([^\]]+)\]\(([\w./-]+\.md)(#[\w-]+)?\)/g, (_, text, ref, hash = "") => {
    if (!ctx.FILE_ENTITY[ref]) throw new Error(`a visual links to ${ref}, which has no page`);
    return `<a href="${ctx.entities[ctx.FILE_ENTITY[ref]].url}${hash}">${text}</a>`;
  });
const REF_RE = /\{((?:data|derived)\/[^}]+)\}/g;
// {data/...} and {derived/...} in a visual's text, filled from the rows so the file holds no numbers
export const fill = (ctx, v, text, fmt = money) =>
  (text || "").replace(REF_RE, (_, ref) => {
    const [row, column] = ref.split(":"); // {data/<file>/<id>:<column>} reads that column
    return fmt(rowOf(ctx, v, row, column));
  });
// A flow arrow's amount (adr/20261215-1119-flow-arrow-amounts.md): its lines, and the citations of the rows they read
export const amountLines = (a) => [a.amount || []].flat();
export const amountCites = (ctx, v, a) =>
  amountLines(a).flatMap((t) => [...t.matchAll(REF_RE)].map((m) => rowOf(ctx, v, ...m[1].split(":")).cite));
// An amount of $1 billion or more reads in billions ($9.9 billion), in the picture and the text versions alike; the
// visual's own page cites each row for the exact figure
export const flowMoney = (r) =>
  r.unit === "$M" && Math.abs(Number(r.value)) >= 1000 ? `$${(Number(r.value) / 1000).toFixed(1)} billion` : money(r);
export const amountText = (ctx, v, a) =>
  a.amount
    ? `. Amount: ${esc(
        amountLines(a)
          .map((t) => fill(ctx, v, t, flowMoney))
          .join("; "),
      )}`
    : "";
// A steps visual's figure (adr/20261205-0547-worked-example-steps-from-data-rows.md): {ref:column|spec} in its text, in
// the row's own unit. The spec rounds to that many decimals (|0), shows dollars as millions (|M2) or drops the unit (|#);
// a negative figure gets a minus sign before the $ (−$41.75)
const STEP_REF = /\{((?:data|derived)\/[^}|:]+)(?::([\w-]+))?(?:\|([^}]*))?\}/g;
export function figure(r, spec = "") {
  const m = spec.match(/^([M#]?)(\d?)$/);
  if (!m) throw new Error(`bad display spec |${spec}`);
  const [, mode, d] = m;
  const n = Number(r.value);
  const abs =
    mode === "M" ? (Math.abs(n) / 1e6).toFixed(d || 2) : d ? Math.abs(n).toFixed(d) : String(r.value).replace(/^-/, "");
  const s = `${n < 0 ? "−" : ""}${r.unit?.startsWith("$") || mode === "M" ? "$" : ""}${thousands(abs)}`;
  if (mode === "M" || r.unit === "$M") return `${s} million`;
  if (mode === "#" || !r.unit || r.unit === "$") return s;
  return r.unit === "%" ? `${s}%` : `${s} ${r.unit}`;
}
export const stepRefs = (text) => [...(text || "").matchAll(STEP_REF)];
export const fillStep = (ctx, v, text) =>
  (text || "").replace(STEP_REF, (_, ref, column, spec) => figure(rowOf(ctx, v, ref, column || "value"), spec));
// Every text in a step, and the rows its bar points to
export const stepTexts = (st) => [
  ...st.equation,
  ...st.rows.flatMap((r) => [r.label, ...(r.cells || [])]),
  ...(st.notes || []),
  st.bar?.label || "",
];
// A flow's groups (containers) and boxes, in reading order: rows top to bottom, groups left to right
export const flowGroups = (v) => (v.rows || []).flatMap((r) => r.groups);
export const flowBoxes = (v) => flowGroups(v).flatMap((g) => g.boxes);
// A conditions visual's boxes (adr/20261212-0739-conditions-visuals.md) and the rows its seat grids read
export const condBoxes = (v) => (v.kind === "conditions" ? v.groups : []).flatMap((g) => g.boxes);
export const condSeatRows = (ctx, v, b) =>
  b.seats ? [b.seats.total, b.seats.needed].map((ref) => rowOf(ctx, v, ref, "members")) : [];
export const tagsIn = (s) => s.match(/\[(?:SRC|VID|NEWS|PPSARCH|DER):[^\]]+\]/g) || [];

// A flow's text version, generated from the same file so it can't disagree with the picture
export function visualText(ctx, v) {
  const li = (items) => `<ul>${items.map((t) => `<li>${t}</li>`).join("")}</ul>`;
  if (v.kind === "conditions") {
    const open = (x) => (x.open ? ` (not yet confirmed: ${esc(x.open)})` : "");
    const box = (b) =>
      `${esc(b.label)}${b.seats ? ` (${esc(condSeatLine(condSeats(ctx, v, b)))})` : ""}${open(b)}` +
      (b.items ? `. One of: ${b.items.map((i) => esc(i.label) + open(i)).join("; ")}` : "") +
      (b.note ? `. ${esc(b.note.label)}` : "");
    return li([
      ...v.groups.map((g) => `${g.mode === "all" ? "All of these" : "At least one of these"}:${li(g.boxes.map(box))}`),
      ...(v.result ? [`Result: ${esc(v.result.label)}${open(v.result)}`] : []),
    ]);
  }
  const notes = v.notes?.length ? `<p>Notes:</p>${li(v.notes.map((n) => esc(plain(fill(ctx, v, n)))))}` : "";
  const box = Object.fromEntries(flowBoxes(v).map((b) => [b.id, b]));
  return (
    li(
      flowGroups(v).map(
        (g) =>
          `<strong>${esc(g.name)}</strong>` +
          li(
            g.boxes.map((b) => {
              const to = v.arrows
                .filter((a) => a.from === b.id)
                .map(
                  (a) =>
                    `to ${esc(box[a.to].label)}: ${esc(a.label)}${a.open ? ` (${esc(a.open)})` : ""}` +
                    amountText(ctx, v, a),
                );
              return `${esc(b.label)}${b.open ? ` (not yet confirmed: ${esc(b.open)})` : ""}${to.length ? li(to) : ""}`;
            }),
          ),
      ),
    ) + notes
  );
}

export const lineRows = (ctx, v, s) => s.points.map((ref) => (ref ? rowOf(ctx, v, ref, s.column) : null));

export const condSeats = (ctx, v, b) => {
  const [total, needed] = condSeatRows(ctx, v, b).map((r) => Number(r.value));
  return { total, needed, chamber: ctx.dataRows[b.seats.total].chamber };
};
export const condSeatLine = (s) => `${s.needed} of ${s.total} members, if every seat is filled`;
// A visual's notes: a heading on its own page, a disclosure when embedded in another page
export const notesBlock = (here, title, html) =>
  here
    ? `<h3 class="viz-notes-title">${title}</h3>${html}`
    : `<details class="viz-fns"><summary>${title}</summary>${html}</details>`;
