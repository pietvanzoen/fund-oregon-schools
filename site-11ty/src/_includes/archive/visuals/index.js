// pattern: functional core
// Every citation a visual rests on, and the dispatcher to each visual's renderer.

import { escapeHtml } from "../../../assets/html.js";
import { TAG_RE } from "../format.js";
import { renderBars } from "./bars.js";
import { renderCalendar } from "./calendar.js";
import { renderConditions } from "./conditions.js";
import { buildFlowSteps, renderFlow } from "./flow.js";
import { renderLine } from "./line.js";
import { renderPie } from "./pie.js";
import {
  DIAGRAMS,
  findStepRefs,
  findTags,
  getConditionBoxes,
  getFlowBoxes,
  getLineRows,
  getRow,
  getSeatRows,
  getStepTexts,
  renderVisualText,
} from "./rows.js";
import { renderSankey } from "./sankey.js";
import { renderSteps } from "./steps.js";

// Every citation a visual rests on, in order, once
export function findVisualTags(ctx, v) {
  return [
    ...new Set(
      [
        ...(v.bars || []).flatMap((b) =>
          [...(b.ref ? [b] : []), ...(b.parts || [])].map((x) => getRow(ctx, v, x.ref, x.column ?? b.column).cite),
        ),
        ...(v.bars || []).map((b) => b.note || ""),
        ...[...(v.series || []), ...(v.table_columns || [])].flatMap((x) => [
          ...getLineRows(ctx, v, x)
            .filter(Boolean)
            .map((r) => r.cite),
          x.gap || "",
        ]),
        ...[
          v.total,
          ...(v.kind === "pie" ? v.groups : []).flatMap((g) => [g, ...g.slices].flatMap((x) => [x.ref, x.share])),
        ]
          .filter(Boolean)
          .map((ref) => getRow(ctx, v, ref).cite),
        ...(v.notes || []),
        ...(v.markers || []).map((m) => m.note || ""),
        ...getFlowBoxes(v).map((b) => b.cite || ""),
        ...(v.arrows || []).map((a) => a.cite || ""),
        ...getConditionBoxes(v).flatMap((b) => [b.cite || "", ...getSeatRows(ctx, v, b).map((r) => r.cite)]),
        ...getConditionBoxes(v).flatMap((b) =>
          [...(b.items || []), ...(b.note ? [b.note] : [])].map((i) => i.cite || ""),
        ),
        v.result?.cite || "",
        ...(v.kind === "sankey" ? v.links.map((link) => getRow(ctx, v, link.ref).cite) : []),
        ...(v.kind === "calendar"
          ? v.lanes.flatMap((lane) => lane.events.map((ref) => ctx.dataRows[ref]?.source || ""))
          : []),
        ...(v.steps || []).flatMap((st) => [
          st.cite,
          ...(st.notes || []),
          ...getStepTexts(st)
            .flatMap(findStepRefs)
            .map(([, ref, column]) => getRow(ctx, v, ref, column || "value").cite),
          ...(st.bar?.parts || []).map((x) => getRow(ctx, v, x.ref, "value").cite),
        ]),
        ...(v.table
          ? [
              v.table.cite,
              ...(v.table.notes || []),
              ...getStepTexts({ equation: [], ...v.table })
                .flatMap(findStepRefs)
                .map(([, ref, column]) => getRow(ctx, v, ref, column || "value").cite),
            ]
          : []),
      ].flatMap(findTags),
    ),
  ];
}

// One visual, its citation tags left raw for Page.render to turn into chips. On its own page (`here`) it carries its
// notes and every citation; embedded elsewhere it shows neither and links to that page, so the picture stays readable
export function renderVisual(ctx, id, here) {
  const v = ctx.visuals[id];
  if (!v) throw new Error(`no visual ${id} (analysis/visuals/${id}.json)`);
  const body = {
    bars: (v) => renderBars(ctx, v, here),
    pie: (v) => renderPie(ctx, v, here),
    line: (v) => renderLine(ctx, v, here),
    flow: (v) => renderFlow(v) + (here ? buildFlowSteps(v) : ""),
    steps: (v) => renderSteps(ctx, v, here),
    conditions: (v) => renderConditions(ctx, v, here),
    calendar: (v) => renderCalendar(ctx, v, here),
    sankey: (v) => renderSankey(ctx, v, here),
  }[v.kind];
  if (!body) throw new Error(`analysis/visuals/${id}.json: unknown kind ${v.kind}`);
  const html = here ? body(v) : body(v).replace(new RegExp(` ?${TAG_RE.source}`, "g"), "");
  return (
    `<figure class="box chart viz viz-${v.kind}"${here ? ` aria-label="${escapeHtml(v.title)}"` : ""}>${here ? "" : `<figcaption class="chart-title">${escapeHtml(v.title)}</figcaption>`}${html}` +
    (here && v.notes?.length && v.kind === "flow" // a chart's notes are in its own list
      ? `<h3 class="viz-notes-title">Notes</h3><ul class="viz-notes">${v.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}</ul>`
      : "") +
    (here || v.kind !== "flow" // a flow's page lists each step; a steps visual is its own text version; a chart's labels and notes are its text version
      ? ""
      : `<details class="viz-text"><summary>Text version</summary>${renderVisualText(ctx, v)}</details>`) +
    (here
      ? ""
      : `<p class="chart-src"><a href="/visuals/${id}/">Sources${v.notes?.length && v.kind === "flow" ? " and notes" : ""} for this ${DIAGRAMS.has(v.kind) ? "diagram" : "chart"}</a></p>`) +
    `</figure>`
  );
}
