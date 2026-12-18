// pattern: functional core
// The sankey (adr/20261216-2324-sankey-visuals.md): money flowing between nodes in columns, each band as wide as its
// amount on one scale, so the picture shows sizes; the text version lists every link.

import { escapeHtml } from "../../../assets/html.js";
import { formatAmount } from "../format.js";
import { buildSankeyLayout, SANKEY } from "./layout.js";
import { computeHalfUnit, formatRefs, getRow, renderNotesBlock, renderVizLinks } from "./rows.js";

// shortcut: amounts are $M only (another unit stops the build), until a sankey needs another unit

// shortcut: label widths aren't measured; a label longer than the right margin (about 30 characters) runs off the
// picture, so keep node labels short or widen SANKEY.RW
export function renderSankey(ctx, v, here) {
  const links = v.links.map((link) => {
    const r = getRow(ctx, v, link.ref);
    if (r.unit !== "$M")
      throw new Error(`analysis/visuals/${v.id}.json: ${link.ref} is in ${r.unit}, but a sankey draws $M only`);
    return { ...link, n: Number(r.value), half: computeHalfUnit(r.value) };
  });
  const sum = (id, end) => links.filter((link) => link[end] === id).reduce((a, link) => a + link.n, 0);
  // A middle node passes on what it takes in, to within half a unit of each figure's last digit (as make check allows)
  for (const x of v.nodes) {
    const [i, o] = [sum(x.id, "to"), sum(x.id, "from")];
    const tol = links.filter((link) => link.from === x.id || link.to === x.id).reduce((a, link) => a + link.half, 0);
    if (i && o && Math.abs(i - o) > tol + 1e-9)
      throw new Error(`analysis/visuals/${v.id}.json: node ${x.id} takes in ${i} but sends on ${o}`);
  }
  const { W, NW } = SANKEY;
  const { nodes, bands, H } = buildSankeyLayout(v.nodes, links);
  const byId = Object.fromEntries(nodes.map((x) => [x.id, x]));
  const r = (x) => +x.toFixed(2);
  // A band takes the colour of the stream its source node is in (`streams`, in order: sk-s1 to sk-s5); the key names
  // each colour, and the labels and text version name every source, so colour is a second cue
  const streams = v.streams || [];
  const streamClass = (id) => {
    const i = streams.findIndex((s) => s.id === byId[id].stream);
    return i < 0 ? "" : ` sk-s${i + 1}`;
  };
  const key = streams.length
    ? `<ul class="sk-key">${streams.map((s, i) => `<li><span class="viz-swatch sk-sw sk-s${i + 1}" aria-hidden="true"></span>${escapeHtml(s.label)}</li>`).join("")}</ul>`
    : "";
  const paths = bands.map(
    (b) =>
      `<path class="sk-link${streamClass(b.from)}" d="M${r(b.x1)} ${r(b.y1)}C${r(b.mid)} ${r(b.y1)} ${r(b.mid)} ${r(b.y2)} ${r(b.x2)} ${r(b.y2)}" stroke-width="${r(b.w)}"/>`,
  );
  // labels sit on a halo
  const LABEL_CLS = { left: " sk-left", mid: " sk-mid", right: "" };
  const labels = nodes.map(
    (x) =>
      `<text class="sk-label${LABEL_CLS[x.side]}" x="${r(x.tx)}" y="${r(x.ty)}"><tspan x="${r(x.tx)}">${escapeHtml(x.label)}</tspan>` +
      `<tspan class="sk-amount" x="${r(x.tx)}" dy="16">${escapeHtml(formatAmount(x.n, "$M", "node"))}</tspan></text>`,
  );
  const table =
    `<section class="viz-line-scroll" aria-label="${escapeHtml(v.title)}: table" tabindex="0"><table class="viz-line-table"><caption class="vh">${escapeHtml(v.title)}</caption><thead><tr><th scope="col">From</th><th scope="col">To</th><th scope="col">Amount</th></tr></thead><tbody>` +
    links
      .map(
        (link) =>
          `<tr><th scope="row">${escapeHtml(byId[link.from].label)}</th><td class="sk-to">${escapeHtml(byId[link.to].label)}</td><td>${escapeHtml(formatAmount(link.n, "$M", "table"))}</td></tr>`,
      )
      .join("") +
    `</tbody></table></section>`;
  const notes = (v.notes || []).map((t) => renderVizLinks(ctx, escapeHtml(formatRefs(ctx, v, t))));
  return (
    (v.subtitle ? `<p class="viz-sub">${escapeHtml(v.subtitle)}</p>` : "") +
    key +
    `<div class="sk-svg"><svg viewBox="0 0 ${W} ${r(H)}" role="img" aria-label="${escapeHtml(v.title)}. The text version follows." focusable="false">` +
    paths.join("") +
    nodes.map((x) => `<rect class="sk-node" x="${r(x.x)}" y="${r(x.y)}" width="${NW}" height="${r(x.h)}"/>`).join("") +
    labels.join("") +
    `</svg></div>` +
    renderNotesBlock(
      here,
      "Notes and text version",
      table + (notes.length ? `<ul class="viz-notes">${notes.map((t) => `<li>${t}</li>`).join("")}</ul>` : ""),
    )
  );
}
