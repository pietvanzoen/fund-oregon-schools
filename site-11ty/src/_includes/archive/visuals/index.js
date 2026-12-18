// pattern: functional core
// Every citation a visual rests on, and the dispatcher to each visual's renderer.

import { esc } from "../../../assets/html.js";
import { TAG_RE } from "../format.js";
import { barsHtml } from "./bars.js";
import { calendarHtml } from "./calendar.js";
import { conditionsHtml } from "./conditions.js";
import { flowSteps, flowSvg } from "./flow.js";
import { lineHtml } from "./line.js";
import { pieHtml } from "./pie.js";
import {
  condBoxes,
  condSeatRows,
  DIAGRAMS,
  flowBoxes,
  lineRows,
  rowOf,
  stepRefs,
  stepTexts,
  tagsIn,
  visualText,
} from "./rows.js";
import { sankeyHtml } from "./sankey.js";
import { stepsHtml } from "./steps.js";

// Every citation a visual rests on, in order, once
export const visualTags = (ctx, v) => [
  ...new Set(
    [
      ...(v.bars || []).flatMap((b) =>
        [...(b.ref ? [b] : []), ...(b.parts || [])].map((x) => rowOf(ctx, v, x.ref, x.column ?? b.column).cite),
      ),
      ...(v.bars || []).map((b) => b.note || ""),
      ...[...(v.series || []), ...(v.table_columns || [])].flatMap((x) => [
        ...lineRows(ctx, v, x)
          .filter(Boolean)
          .map((r) => r.cite),
        x.gap || "",
      ]),
      ...[
        v.total,
        ...(v.kind === "pie" ? v.groups : []).flatMap((g) => [g, ...g.slices].flatMap((x) => [x.ref, x.share])),
      ]
        .filter(Boolean)
        .map((ref) => rowOf(ctx, v, ref).cite),
      ...(v.notes || []),
      ...(v.markers || []).map((m) => m.note || ""),
      ...flowBoxes(v).map((b) => b.cite || ""),
      ...(v.arrows || []).map((a) => a.cite || ""),
      ...condBoxes(v).flatMap((b) => [b.cite || "", ...condSeatRows(ctx, v, b).map((r) => r.cite)]),
      ...condBoxes(v).flatMap((b) => [...(b.items || []), ...(b.note ? [b.note] : [])].map((i) => i.cite || "")),
      v.result?.cite || "",
      ...(v.kind === "sankey" ? v.links.map((l) => rowOf(ctx, v, l.ref).cite) : []),
      ...(v.kind === "calendar" ? v.lanes.flatMap((l) => l.events.map((ref) => ctx.dataRows[ref]?.source || "")) : []),
      ...(v.steps || []).flatMap((st) => [
        st.cite,
        ...(st.notes || []),
        ...stepTexts(st)
          .flatMap(stepRefs)
          .map(([, ref, column]) => rowOf(ctx, v, ref, column || "value").cite),
        ...(st.bar?.parts || []).map((x) => rowOf(ctx, v, x.ref, "value").cite),
      ]),
      ...(v.table
        ? [
            v.table.cite,
            ...(v.table.notes || []),
            ...stepTexts({ equation: [], ...v.table })
              .flatMap(stepRefs)
              .map(([, ref, column]) => rowOf(ctx, v, ref, column || "value").cite),
          ]
        : []),
    ].flatMap(tagsIn),
  ),
];

// One visual, its citation tags left raw for Page.render to turn into chips. On its own page (`here`) it carries its
// notes and every citation; embedded elsewhere it shows neither and links to that page, so the picture stays readable
export function visualHtml(ctx, id, here) {
  const v = ctx.visuals[id];
  if (!v) throw new Error(`no visual ${id} (analysis/visuals/${id}.json)`);
  const body = {
    bars: (v) => barsHtml(ctx, v, here),
    pie: (v) => pieHtml(ctx, v, here),
    line: (v) => lineHtml(ctx, v, here),
    flow: (v) => flowSvg(v) + (here ? flowSteps(v) : ""),
    steps: (v) => stepsHtml(ctx, v, here),
    conditions: (v) => conditionsHtml(ctx, v, here),
    calendar: (v) => calendarHtml(ctx, v, here),
    sankey: (v) => sankeyHtml(ctx, v, here),
  }[v.kind];
  if (!body) throw new Error(`analysis/visuals/${id}.json: unknown kind ${v.kind}`);
  const html = here ? body(v) : body(v).replace(new RegExp(` ?${TAG_RE.source}`, "g"), "");
  return (
    `<figure class="box chart viz viz-${v.kind}"${here ? ` aria-label="${esc(v.title)}"` : ""}>${here ? "" : `<figcaption class="chart-title">${esc(v.title)}</figcaption>`}${html}` +
    (here && v.notes?.length && v.kind === "flow" // a chart's notes are in its own list
      ? `<h3 class="viz-notes-title">Notes</h3><ul class="viz-notes">${v.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`
      : "") +
    (here || v.kind !== "flow" // a flow's page lists each step; a steps visual is its own text version; a chart's labels and notes are its text version
      ? ""
      : `<details class="viz-text"><summary>Text version</summary>${visualText(ctx, v)}</details>`) +
    (here
      ? ""
      : `<p class="chart-src"><a href="/visuals/${id}/">Sources${v.notes?.length && v.kind === "flow" ? " and notes" : ""} for this ${DIAGRAMS.has(v.kind) ? "diagram" : "chart"}</a></p>`) +
    `</figure>`
  );
}
