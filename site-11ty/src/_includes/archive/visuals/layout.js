// pattern: functional core
// Where chart marks and labels go, as plain numbers: the renderers turn these into markup (#490).

// A pie ring: each item's start and end angle in degrees, the ring scaled to its own sum (a rounding gap between the
// slices and their group would otherwise open a hole)
export function computeRingAngles(values, file) {
  const sum = values.reduce((a, n) => a + n, 0);
  if (!(sum > 0)) throw new Error(`${file}: a ring adds up to ${sum}`);
  let at = 0;
  return values.map((n) => {
    const from = (at / sum) * 360;
    at += n;
    return { from, to: (at / sum) * 360 };
  });
}

// A line chart's x label at index i of n: the first and last sit flush with the plot's edges; at most about 11 show at
// any width (every stride-th, none crowding the first or last); up to two between show at article width ("" here,
// "minor" hides at article width); first and last only on a phone. Every point keeps its tick
export function getTickClass(i, n) {
  const stride = Math.ceil((n - 1) / 12);
  const every = stride * Math.ceil((n - 1) / 3 / stride);
  if (i === 0) return "first";
  if (i === n - 1) return "last";
  if (i % stride || i < stride * 1.5 || n - 1 - i < stride * 1.5) return "tick";
  return i % every ? "minor" : "";
}

// Labels pushed apart so none overlap and none pass `max`: each item has a y and, unless `gap` is given, a height h
export function computeSpread(items, max, gap) {
  const out = items.map((x) => ({ ...x })).sort((a, b) => a.y - b.y);
  const d = (a, b) => gap ?? (a.h + b.h) / 2 + 4;
  for (let i = 1; i < out.length; i++) out[i].y = Math.max(out[i].y, out[i - 1].y + d(out[i - 1], out[i]));
  for (let i = out.length - 1; i >= 0; i--)
    out[i].y = Math.min(out[i].y, i === out.length - 1 ? max : out[i + 1].y - d(out[i], out[i + 1]));
  return out;
}

// How many lines a series name takes at the line's end, about 12 characters a line
export function countWrappedLines(t) {
  let lines = 1;
  let len = 0;
  for (const w of t.split(" ")) {
    if (len && len + w.length >= 12) [lines, len] = [lines + 1, 0];
    len += w.length + 1;
  }
  return lines;
}

// A line chart's end and start labels in px (ys: each series' points as % from the top, null for a gap); a start
// label is left out where it would cover another line's first point.
// shortcut: a label's height is estimated (12 characters a line, plus its value), until labels overlap; then measure
export function computeLineLabels(ys, names, height) {
  const px = (j, i) => (ys[j][i] / 100) * height;
  const ends = ys.map((s) => s.findLastIndex((y) => y !== null));
  const firsts = ys.map((s) => s.findIndex((y) => y !== null));
  const endLabels = computeSpread(
    ys.map((_, j) => ({ j, i: ends[j], y: px(j, ends[j]), h: (countWrappedLines(names[j]) + 1) * 16 })),
    height,
  );
  const startLabels = computeSpread(
    ys.map((_, j) => ({ j, i: firsts[j], y: px(j, firsts[j]) })),
    height,
    17,
  ).filter(
    ({ j, y }) =>
      !ys.some((_, k) => k !== j && firsts[k] === firsts[j] && px(k, firsts[k]) > y - 26 && px(k, firsts[k]) < y - 2),
  );
  return { ends: endLabels, starts: startLabels };
}

// The sankey's nodes, bands and height in viewBox units (adr/20261216-2324-sankey-visuals.md)
export const SANKEY = {
  W: 760,
  LW: 190, // room for the first column's labels, left of its nodes
  RW: 220, // room for the last column's labels
  NW: 12,
  GAP: 40, // between nodes in a column: two label lines fit
  PLOT: 480,
  TOP: 44, // room for a label above a node at the top
  MIN: 1, // a band too thin to see is drawn this wide
};
export function buildSankeyLayout(nodeSpecs, links) {
  const { W, LW, RW, NW, GAP, PLOT, TOP, MIN } = SANKEY;
  const cols = Math.max(...nodeSpecs.map((x) => x.col)) + 1;
  const sum = (id, end) => links.filter((link) => link[end] === id).reduce((a, link) => a + link.n, 0);
  const nodes = nodeSpecs.map((x) => ({ ...x, n: Math.max(sum(x.id, "from"), sum(x.id, "to")) }));
  const byId = Object.fromEntries(nodes.map((x) => [x.id, x]));
  const inCol = (c) => nodes.filter((x) => x.col === c);
  const k = Math.min(
    ...[...Array(cols).keys()].map((c) => (PLOT - GAP * (inCol(c).length - 1)) / inCol(c).reduce((a, x) => a + x.n, 0)),
  );
  const colX = (c) => LW + (c * (W - LW - RW - NW)) / Math.max(cols - 1, 1);
  const outAt = {},
    inAt = {};
  // after the first column a node starts level with its first incoming band, so bands run straight where they can
  for (let c = 0; c < cols; c++) {
    let bottom = TOP - GAP;
    for (const x of inCol(c)) {
      const first = links.find((link) => link.to === x.id);
      const want = first ? outAt[first.from][links.indexOf(first)] : TOP;
      x.x = colX(c);
      x.y = Math.max(want, bottom + GAP);
      x.h = Math.max(x.n * k, MIN);
      bottom = x.y + x.h;
      let o = x.y; // where each outgoing band leaves, in file order
      outAt[x.id] = {};
      for (const link of links.filter((link) => link.from === x.id)) {
        outAt[x.id][links.indexOf(link)] = o;
        o += link.n * k;
      }
    }
  }
  for (const x of nodes) {
    let o = x.y;
    inAt[x.id] = {};
    for (const link of links.filter((link) => link.to === x.id)) {
      inAt[x.id][links.indexOf(link)] = o;
      o += link.n * k;
    }
  }
  const bands = links.map((link, i) => {
    const s = byId[link.from],
      t = byId[link.to],
      x1 = s.x + NW,
      x2 = t.x;
    return {
      from: link.from,
      w: Math.max(link.n * k, MIN),
      x1,
      x2,
      mid: (x1 + x2) / 2,
      y1: outAt[s.id][i] + (link.n * k) / 2,
      y2: inAt[t.id][i] + (link.n * k) / 2,
    };
  });
  // The first column's labels sit left of their nodes, a node money passes through has its label above it (the
  // columns are too close for a label beside it), and the rest, later sources included, sit right of their nodes
  for (const x of nodes) {
    const through = x.col > 0 && links.some((link) => link.from === x.id) && links.some((link) => link.to === x.id);
    x.side = x.col === 0 ? "left" : through ? "mid" : "right";
    x.tx = x.col === 0 ? x.x - 6 : through ? x.x + NW / 2 : x.x + NW + 6;
    x.ty = through ? x.y - 24 : x.y + x.h / 2 - 3;
  }
  return { nodes, bands, H: Math.max(...nodes.map((x) => x.y + x.h)) + TOP + 16 };
}
