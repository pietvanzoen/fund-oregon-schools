// pattern: functional core
// The conditions visual.

import { escapeHtml } from "../../../assets/html.js";
import { renderIcon } from "../../icons.js";
import { computeSeats, formatSeatLine, getSeatRows, renderNotesBlock, renderVisualText } from "./rows.js";

// A rule's conditions (adr/20261212-0739-conditions-visuals.md): groups of cards, each group "All of these" or "At least one of
// these", joined by "and"; cards of an "any" group are joined by "or". A box may list items ("One of:"), add a cited note and draw a seat grid
// from two rows: seats needed out of seats total, one plain element per seat. The joining words are real text

export function renderConditions(ctx, v, here) {
  const cite = (x) => (here && x.cite ? ` ${x.cite}` : "");
  const card = (b) => {
    const s = b.seats && computeSeats(ctx, v, b);
    const seatCites =
      b.seats && here
        ? ` ${getSeatRows(ctx, v, b)
            .map((r) => r.cite)
            .join(" ")}`
        : "";
    return (
      `<div class="cond-card${b.open ? " open" : ""}"><p class="cond-label">${b.icon ? renderIcon(b.icon, "i cond-i") : ""}${escapeHtml(b.label)}${cite(b)}</p>` +
      (b.open ? `<p class="flow-open">Not yet confirmed: ${escapeHtml(b.open)}</p>` : "") +
      (s
        ? `<p class="cond-n">${escapeHtml(formatSeatLine(s))}${seatCites}</p>` +
          `<div class="cond-seats" role="img" aria-label="${s.needed} of ${s.total} ${escapeHtml(s.chamber)} members needed, if every seat is filled">` +
          Array.from(
            { length: s.total },
            (_, i) => `<span class="cond-seat${i < s.needed ? " on" : ""}" aria-hidden="true"></span>`,
          ).join("") +
          `</div>`
        : "") +
      (b.items
        ? `<p class="cond-one">One of:</p><ul class="cond-items">${b.items.map((i) => `<li${i.open ? ' class="open"' : ""}>${escapeHtml(i.label)}${i.open ? ` <span class="flow-open">Not yet confirmed: ${escapeHtml(i.open)}</span>` : cite(i)}</li>`).join("")}</ul>`
        : "") +
      (b.note ? `<p class="cond-note">${escapeHtml(b.note.label)}${cite(b.note)}</p>` : "") +
      `</div>`
    );
  };
  const key = (g) =>
    g.boxes.some((b) => b.seats)
      ? `<ul class="cond-key"><li><span class="cond-seat on" aria-hidden="true"></span> Votes needed (not any party's seats)</li><li><span class="cond-seat" aria-hidden="true"></span> Other seats</li></ul>`
      : "";
  const groups = v.groups
    .map(
      (g) =>
        `<div class="cond-group"><p class="cond-head">${g.mode === "all" ? "All of these" : "At least one of these"}</p>` +
        `<div class="cond-cards">${g.boxes.map(card).join(g.mode === "any" ? `<p class="cond-join">or</p>` : "")}</div>${key(g)}</div>`,
    )
    .join(`<p class="cond-join cond-and">and</p>`);
  const text = renderVisualText(ctx, v);
  return (
    groups +
    (v.result
      ? `<p class="cond-arrow"><span aria-hidden="true">\u2193</span><span class="vh">Then</span></p><div class="cond-result${v.result.open ? " open" : ""}"><p class="cond-label">${v.result.icon ? renderIcon(v.result.icon, "i cond-i") : ""}${escapeHtml(v.result.label)}${cite(v.result)}</p>${v.result.open ? `<p class="flow-open">Not yet confirmed: ${escapeHtml(v.result.open)}</p>` : ""}</div>`
      : "") +
    renderNotesBlock(here, "Text version", text)
  );
}
