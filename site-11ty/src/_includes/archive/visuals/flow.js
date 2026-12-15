// The flow diagram.

import { esc } from "../../../assets/html.js";
import { amountCites, amountLines, fill, flowBoxes, flowGroups, flowMoney } from "./rows.js";

// Each step with its citations, as a list under the diagram on its own page
export function flowSteps(ctx, v) {
  const box = Object.fromEntries(flowBoxes(v).map((b) => [b.id, b]));
  const amount = (a) =>
    a.amount
      ? `. Amount: ${esc(
          amountLines(a)
            .map((t) => fill(ctx, v, t))
            .join("; "),
        )} ${amountCites(ctx, v, a).join(" ")}`
      : "";
  const goes = (b) =>
    v.arrows
      .filter((a) => a.from === b.id)
      .map(
        (a) =>
          `<li${a.open ? ' class="open"' : ""}><span aria-hidden="true">→ </span>` +
          `<a href="#${v.id}-${a.to}">${esc(box[a.to].label)}</a>: ${esc(a.label)} ${a.cite || `<em>(${esc(a.open)})</em>`}${amount(a)}</li>`,
      )
      .join("");
  return `<h3>Each step and its source</h3><ol class="flow">${flowGroups(v)
    .map(
      (g) =>
        `<li class="flow-row"><p class="flow-row-name">${esc(g.name)}</p><ul class="flow-boxes">${g.boxes
          .map(
            (b) =>
              `<li class="flow-box${b.open ? " open" : ""}" id="${v.id}-${b.id}"><p class="flow-label"><strong>${esc(b.label)}</strong> ${b.cite || ""}</p>` +
              (b.open ? `<p class="flow-open">Not yet confirmed: ${esc(b.open)}</p>` : "") +
              (goes(b) ? `<ul class="flow-to">${goes(b)}</ul>` : "") +
              `</li>`,
          )
          .join("")}</ul></li>`,
    )
    .join("")}</ol>`;
}

// The flow as one SVG drawn at build time, desktop first (on phones it scales down and readers zoom): each row of the file is a band of
// containers (groups) side by side on a grid of `columns`, boxes sit in a row inside their container, arrows run box to box.
// shortcut: label width is estimated at 0.56em per character, not measured; if a label overflows, shorten it or widen W
export function flowSvg(ctx, v) {
  const W = 760,
    AFS = 13, // an amount's font size and line height
    ALH = 16,
    M = 2,
    GUT = 16,
    PAD = 12,
    GAP = 10,
    BAND = 52,
    FS = 15,
    LH = 19,
    TOP = 32;
  const colW = (W - 2 * M - GUT * (v.columns - 1)) / v.columns;
  const wrap = (t, w) =>
    t.split(" ").reduce((out, word) => {
      const next = out.length ? `${out.at(-1)} ${word}` : word;
      if (out.length && next.length * FS * 0.56 <= w - 16) out[out.length - 1] = next;
      else out.push(word);
      return out;
    }, []);
  // An arrow's amount, filled from its rows, one entry per line; and its width estimated like a label's
  const amounts = Object.fromEntries(
    v.arrows
      .filter((a) => a.amount)
      .map((a) => [`${a.from}>${a.to}`, amountLines(a).map((t) => fill(ctx, v, t, flowMoney))]),
  );
  const amountOf = (a) => amounts[`${a.from}>${a.to}`];
  const amountW = (lines) => Math.max(...lines.map((l) => l.length * AFS * 0.56)) + 16;
  const at = {},
    groups = [];
  let y = M;
  for (const row of v.rows) {
    let col = 0,
      bandH = 0;
    const band = row.groups.map((g) => {
      const x = M + col * (colW + GUT),
        w = g.span * colW + (g.span - 1) * GUT;
      col += g.span;
      // an arrow with an amount between two boxes of this group widens the gap so the amount fits above it
      const ids = new Set(g.boxes.map((b) => b.id));
      const gap = Math.max(
        GAP,
        ...v.arrows.filter((a) => amountOf(a) && ids.has(a.from) && ids.has(a.to)).map((a) => amountW(amountOf(a))),
      );
      const bw = Math.min(200, (w - 2 * PAD - gap * (g.boxes.length - 1)) / g.boxes.length);
      const lines = g.boxes.map((b) => wrap(b.label, bw));
      const bh = 14 + LH * Math.max(...lines.map((l) => l.length));
      let bx = x + (w - (g.boxes.length * bw + gap * (g.boxes.length - 1))) / 2;
      g.boxes.forEach((b, i) => {
        at[b.id] = { x: bx, y: y + TOP, w: bw, h: bh, lines: lines[i], open: !!b.open };
        bx += bw + gap;
      });
      bandH = Math.max(bandH, TOP + bh + PAD);
      return { name: g.name, x, w };
    });
    for (const g of band) groups.push({ ...g, y, h: bandH });
    y += bandH + BAND;
  }
  const H = y - BAND + M;
  // Arrows leave the bottom of a box (or its side, to a box in the same row) and spread out where several share a box
  const outs = {},
    ins = {},
    labels = [];
  for (const a of v.arrows.filter((a) => at[a.from].y !== at[a.to].y)) {
    outs[a.from] = [...(outs[a.from] || []), a];
    ins[a.to] = [...(ins[a.to] || []), a];
  }
  for (const id in ins) ins[id].sort((p, q) => at[p.from].x - at[q.from].x);
  const spread = (list, a, b0, len) => b0 + (len * (list.indexOf(a) + 1)) / (list.length + 1);
  const paths = v.arrows.map((a) => {
    const s = at[a.from],
      t = at[a.to];
    let d;
    if (s.y === t.y) {
      // same row: side to side
      const [x1, x2] = s.x < t.x ? [s.x + s.w, t.x - 3] : [s.x, t.x + t.w + 3];
      d = `M${x1} ${s.y + s.h / 2}H${x2}`;
      // an amount sits above a side arrow, its last line just over the line
      if (amountOf(a)) labels.push([(x1 + x2) / 2, s.y + s.h / 2 - 6 - ALH * (amountOf(a).length - 1), amountOf(a)]);
    } else {
      const x1 = spread(outs[a.from], a, s.x, s.w),
        y1 = s.y + s.h,
        x2 = spread(ins[a.to], a, t.x, t.w),
        y2 = t.y - 3,
        mid = (y1 + y2) / 2;
      d = `M${x1.toFixed(1)} ${y1}C${x1.toFixed(1)} ${mid} ${x2.toFixed(1)} ${mid} ${x2.toFixed(1)} ${y2}`;
      // shortcut: an amount sits under its arrow's start, so two amounts leaving one box's bottom would overlap; offset them if a diagram needs that
      if (amountOf(a)) labels.push([x1, y1 + PAD + AFS, amountOf(a)]); // below the container edge
    }
    return `<path class="fs-arrow${a.open ? " open" : ""}" d="${d}" marker-end="url(#${v.id}-head)"/>`;
  });
  const n = (x) => +x.toFixed(1);
  return (
    (v.subtitle ? `<p class="viz-sub">${esc(v.subtitle)}</p>` : "") +
    `<div class="flow-svg"><svg viewBox="0 0 ${W} ${n(H)}" role="img" aria-label="${esc(v.title)}. The text version follows." focusable="false">` +
    `<defs><marker id="${v.id}-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="fs-head"/></marker></defs>` +
    groups
      .map((g) => `<rect class="fs-group" x="${n(g.x)}" y="${n(g.y)}" width="${n(g.w)}" height="${n(g.h)}" rx="12"/>`)
      .join("") +
    paths.join("") + // container names go over the arrows, on a halo, so an arrow passing through never hides one
    groups
      .map((g) => `<text class="fs-group-name" x="${n(g.x + PAD)}" y="${n(g.y + 21)}">${esc(g.name)}</text>`)
      .join("") +
    Object.values(at)
      .map(
        (b) =>
          `<rect class="fs-box${b.open ? " open" : ""}" x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" rx="8"/>` +
          `<text class="fs-label" x="${n(b.x + b.w / 2)}" y="${n(b.y + (b.h - LH * b.lines.length) / 2 + FS)}">${b.lines.map((l, i) => `<tspan x="${n(b.x + b.w / 2)}"${i ? ` dy="${LH}"` : ""}>${esc(l)}</tspan>`).join("")}</text>`,
      )
      .join("") +
    labels // amounts go last, on a halo, over the arrows and container edges they cross
      .map(
        ([x, y, lines]) =>
          `<text class="fs-amount" x="${n(x)}" y="${n(y)}">${lines.map((l, i) => `<tspan x="${n(x)}"${i ? ` dy="${ALH}"` : ""}>${esc(l)}</tspan>`).join("")}</text>`,
      )
      .join("") +
    `</svg></div>`
  );
}
