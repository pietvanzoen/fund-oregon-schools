// pattern: functional core
// The sankey (adr/20261216-2324-sankey-visuals.md): money flowing between nodes in columns, each band as wide as its
// amount on one scale, so the picture shows sizes; the text version lists every link.

import { esc } from "../../../assets/html.js";
import { thousands } from "../format.js";
import { fill, halfUnit, notesBlock, rowOf, vizLinks } from "./rows.js";

// shortcut: amounts are $M only (another unit stops the build), until a sankey needs another unit
// $1 billion and up in billions ($9.9 billion), the rest in millions to one decimal at most ($43.6 million)
// The text version keeps one decimal of millions, as the budget tables print them
const tableAmount = (n) => `$${thousands(n.toFixed(1))} million`;
const amount = (n) =>
  n >= 999.95 ? `$${(n / 1000).toFixed(1)} billion` : `$${thousands(String(Number(n.toFixed(1))))} million`;

// shortcut: label widths aren't measured; a label longer than the right margin (about 30 characters) runs off the
// picture, so keep node labels short or widen RW
export function sankeyHtml(ctx, v, here) {
  const W = 760,
    LW = 190, // room for the first column's labels, left of its nodes
    RW = 220, // room for the last column's labels
    NW = 12,
    GAP = 40, // between nodes in a column: two label lines fit
    PLOT = 480,
    TOP = 44, // room for a label above a node at the top
    MIN = 1; // a band too thin to see is drawn this wide
  const links = v.links.map((l) => {
    const r = rowOf(ctx, v, l.ref);
    if (r.unit !== "$M")
      throw new Error(`analysis/visuals/${v.id}.json: ${l.ref} is in ${r.unit}, but a sankey draws $M only`);
    return { ...l, n: Number(r.value), half: halfUnit(r.value) };
  });
  const cols = Math.max(...v.nodes.map((x) => x.col)) + 1;
  const sum = (id, end) => links.filter((l) => l[end] === id).reduce((a, l) => a + l.n, 0);
  // A middle node passes on what it takes in, to within half a unit of each figure's last digit (as make check allows)
  for (const x of v.nodes) {
    const [i, o] = [sum(x.id, "to"), sum(x.id, "from")];
    const tol = links.filter((l) => l.from === x.id || l.to === x.id).reduce((a, l) => a + l.half, 0);
    if (i && o && Math.abs(i - o) > tol + 1e-9)
      throw new Error(`analysis/visuals/${v.id}.json: node ${x.id} takes in ${i} but sends on ${o}`);
  }
  const nodes = v.nodes.map((x) => ({ ...x, n: Math.max(sum(x.id, "from"), sum(x.id, "to")) }));
  const byId = Object.fromEntries(nodes.map((x) => [x.id, x]));
  const inCol = (c) => nodes.filter((x) => x.col === c);
  const k = Math.min(
    ...[...Array(cols).keys()].map((c) => (PLOT - GAP * (inCol(c).length - 1)) / inCol(c).reduce((a, x) => a + x.n, 0)),
  );
  const colX = (c) => LW + (c * (W - LW - RW - NW)) / Math.max(cols - 1, 1);
  // Each node takes the height of its amount; after the first column a node starts level with its first incoming band
  // (so bands run straight where they can), never closer than GAP below the node above it
  const outAt = {},
    inAt = {};
  for (let c = 0; c < cols; c++) {
    let bottom = TOP - GAP;
    for (const x of inCol(c)) {
      const first = links.find((l) => l.to === x.id);
      const want = first ? outAt[first.from][links.indexOf(first)] : TOP;
      x.x = colX(c);
      x.y = Math.max(want, bottom + GAP);
      x.h = Math.max(x.n * k, MIN);
      bottom = x.y + x.h;
      let o = x.y; // where each outgoing band leaves, in file order
      outAt[x.id] = {};
      for (const l of links.filter((l) => l.from === x.id)) {
        outAt[x.id][links.indexOf(l)] = o;
        o += l.n * k;
      }
    }
  }
  for (const x of nodes) {
    let o = x.y;
    inAt[x.id] = {};
    for (const l of links.filter((l) => l.to === x.id)) {
      inAt[x.id][links.indexOf(l)] = o;
      o += l.n * k;
    }
  }
  const H = Math.max(...nodes.map((x) => x.y + x.h)) + TOP + 16;
  const r = (x) => +x.toFixed(2);
  // A band takes the colour of the stream its source node is in (`streams`, in order: sk-s1 to sk-s5); the key names
  // each colour, and the labels and text version name every source, so colour is a second cue
  const streams = v.streams || [];
  const sCls = (id) => {
    const i = streams.findIndex((s) => s.id === byId[id].stream);
    return i < 0 ? "" : ` sk-s${i + 1}`;
  };
  const key = streams.length
    ? `<ul class="sk-key">${streams.map((s, i) => `<li><span class="viz-swatch sk-sw sk-s${i + 1}" aria-hidden="true"></span>${esc(s.label)}</li>`).join("")}</ul>`
    : "";
  const bands = links.map((l, i) => {
    const s = byId[l.from],
      t = byId[l.to],
      w = Math.max(l.n * k, MIN),
      x1 = s.x + NW,
      x2 = t.x,
      y1 = outAt[s.id][i] + (l.n * k) / 2,
      y2 = inAt[t.id][i] + (l.n * k) / 2,
      mid = (x1 + x2) / 2;
    return `<path class="sk-link${sCls(l.from)}" d="M${r(x1)} ${r(y1)}C${r(mid)} ${r(y1)} ${r(mid)} ${r(y2)} ${r(x2)} ${r(y2)}" stroke-width="${r(w)}"/>`;
  });
  // The first column's labels sit left of their nodes, a node money passes through has its label above it (the
  // columns are too close for a label beside it), and the rest, later sources included, sit right of their nodes;
  // all on a halo
  const labels = nodes.map((x) => {
    const through = x.col > 0 && links.some((l) => l.from === x.id) && links.some((l) => l.to === x.id),
      cls = x.col === 0 ? " sk-left" : through ? " sk-mid" : "",
      tx = x.col === 0 ? x.x - 6 : through ? x.x + NW / 2 : x.x + NW + 6,
      ty = through ? x.y - 24 : x.y + x.h / 2 - 3;
    return (
      `<text class="sk-label${cls}" x="${r(tx)}" y="${r(ty)}"><tspan x="${r(tx)}">${esc(x.label)}</tspan>` +
      `<tspan class="sk-amount" x="${r(tx)}" dy="16">${esc(amount(x.n))}</tspan></text>`
    );
  });
  const table =
    `<section class="viz-line-scroll" aria-label="${esc(v.title)}: table" tabindex="0"><table class="viz-line-table"><caption class="vh">${esc(v.title)}</caption><thead><tr><th scope="col">From</th><th scope="col">To</th><th scope="col">Amount</th></tr></thead><tbody>` +
    links
      .map(
        (l) =>
          `<tr><th scope="row">${esc(byId[l.from].label)}</th><td class="sk-to">${esc(byId[l.to].label)}</td><td>${esc(tableAmount(l.n))}</td></tr>`,
      )
      .join("") +
    `</tbody></table></section>`;
  const notes = (v.notes || []).map((t) => vizLinks(ctx, esc(fill(ctx, v, t))));
  return (
    (v.subtitle ? `<p class="viz-sub">${esc(v.subtitle)}</p>` : "") +
    key +
    `<div class="sk-svg"><svg viewBox="0 0 ${W} ${r(H)}" role="img" aria-label="${esc(v.title)}. The text version follows." focusable="false">` +
    bands.join("") +
    nodes.map((x) => `<rect class="sk-node" x="${r(x.x)}" y="${r(x.y)}" width="${NW}" height="${r(x.h)}"/>`).join("") +
    labels.join("") +
    `</svg></div>` +
    notesBlock(
      here,
      "Notes and text version",
      table + (notes.length ? `<ul class="viz-notes">${notes.map((t) => `<li>${t}</li>`).join("")}</ul>` : ""),
    )
  );
}
