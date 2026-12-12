// Builds every page of the site from analysis/ and sources/, the same files the Python tools read.
// Output: { pages: [{url, title, html, cards}], home }. Templates only wrap it in the layout.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import matter from "@11ty/gray-matter";
import { parse } from "csv-parse/sync";
import markdownIt from "markdown-it";
import { checkFormula } from "../_includes/formula-check.js";
import { icon } from "../_includes/icons.js";
import {
  balance,
  balanceHtml,
  exampleHtml,
  groupHtml,
  groups,
  LOCALE_NAMES,
  localeOf,
  rowHtml,
  SIZE_NAMES,
  signed,
  sizeOf,
  studentsHtml,
  summarize,
  workedExample,
} from "../assets/calculator-core.js";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const REPO = "https://github.com/pietvanzoen/fund-oregon-schools";
const BLOB = `${REPO}/blob/main/`;
const md = markdownIt({ html: true });

const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const csv = (p) => parse(read(p), { columns: true, skip_empty_lines: true, relax_column_count: true });
const jsonl = (p) =>
  read(p)
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l));
// "|" too: escaped text in a Markdown table cell (a chip's data-card id) would otherwise end the cell (#392)
const esc = (s) => String(s ?? "").replace(/[&<>"'|]/g, (c) => `&#${c.charCodeAt(0)};`);
// Wide tables scroll inside their own region, which takes keyboard focus, never the page. Each region is named after
// the heading above it, numbered on repeats, so a screen reader's landmark list can tell them apart.
// A table after a STACK marker stacks its rows on phones: each cell gets its column name, and roles keep the table
// semantics that display:block drops.
const STACK = "<!-- stack -->";
const stackTable = (t) => {
  const names = [...t.matchAll(/<th>([\s\S]*?)<\/th>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim());
  return t
    .replace("<table>", '<table class="stack" role="table">')
    .replace(/<(thead|tbody)>/g, '<$1 role="rowgroup">')
    .replace(/<tr>/g, '<tr role="row">')
    .replace(/<th>/g, '<th role="columnheader">')
    .replace(/<tr role="row">([\s\S]*?)<\/tr>/g, (row) => {
      let i = 0;
      return row.replace(/<td>/g, () => {
        const name = names[i++];
        return `<td role="cell"${name ? ` data-label="${name.replace(/"/g, "&quot;")}"` : ""}>`;
      });
    });
};
const scrollTables = (html, title) => {
  const seen = {};
  const text = (h) => h[2].replace(/<[^>]+>|\s*\{#[\w-]+\}/g, "").trim();
  return html.replace(/(<!-- stack -->\s*)?<table>[\s\S]*?<\/table>/g, (all, stack, at) => {
    const t = stack ? stackTable(all.slice(stack.length)) : all;
    const heads = [...html.slice(0, at).matchAll(/<h([2-6])[^>]*>([\s\S]*?)<\/h\1>/g)];
    const last = heads.pop();
    const h2 = last && last[1] !== "2" ? heads.filter((h) => h[1] === "2").pop() : null;
    let name = `Table: ${last ? [h2, last].filter(Boolean).map(text).join(": ") : esc(title)}`;
    seen[name] = (seen[name] || 0) + 1;
    if (seen[name] > 1) name += ` (${seen[name]})`;
    return `<section class="scroll" tabindex="0" aria-label="${name.replace(/"/g, "&quot;")}">${t}</section>`;
  });
};
const plain = (s) =>
  s
    .replace(/\[(SRC|VID|NEWS|PPSARCH|DER):[^\]]+\]/g, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_]/g, "")
    .replace(/\s+/g, " ")
    .replace(/ ([.,;)])/g, "$1")
    .trim();
// Date of the last commit touching these files, for "Last updated" (CI checks out full history)
const gitDate = (files) => {
  try {
    return execFileSync("git", ["log", "-1", "--format=%cs", "--", ...files], { cwd: ROOT, encoding: "utf8" }).trim();
  } catch {
    return "";
  }
};
const AP_MONTH = ["Jan.", "Feb.", "March", "April", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];
// AP style dates (STYLE.md); a month alone is spelled out ("August 2026")
const MONTH = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const apDate = (iso, end) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${AP_MONTH[m - 1]} ${d}${end ? `-${Number(end)}` : ""}, ${y}`;
};
const apMonth = (iso) => {
  const [y, m] = iso.split("-").map(Number);
  return `${MONTH[m - 1]} ${y}`;
};
// Python-Markdown's toc slugify: drop tags and punctuation, spaces to hyphens
const slug = (h) =>
  h
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c))
    .replace(/&\w+;/g, "")
    .normalize("NFKD")
    .replace(/[^\p{ASCII}]/gu, "")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, "-");
const clip = (s, n = 220) => (s.length <= n ? s : `${s.slice(0, n).replace(/\s+\S*$/, "")}…`);

// ------------------------------------------------------------- data

const queue = csv("sources/_queue.csv");
const manifest = Object.fromEntries(jsonl("sources/_manifest.jsonl").map((r) => [r.path, r]));
const news = Object.fromEntries(jsonl("sources/news/index.jsonl").map((r) => [r.id, r]));
const derived = {};
for (const f of fs.readdirSync(path.join(ROOT, "analysis/derived")).filter((f) => f.endsWith(".csv")))
  for (const r of csv(`analysis/derived/${f}`)) derived[`${f.slice(0, -4)}/${r.id}`] = r;
const srcInfo = {};
for (const r of queue) srcInfo[r.path.trim()] = { title: r.title, date: r.date, url: r.url };
for (const [p, r] of Object.entries(manifest))
  srcInfo[p] = {
    ...srcInfo[p],
    url: r.final_url || r.url,
    copy: r.stored_at, // a recording kept in a release, not in the repo
    title: srcInfo[p]?.title || r.title,
    date: srcInfo[p]?.date || r.date,
  };

const people = csv("analysis/people/people.csv");
const decisions = Object.fromEntries(csv("analysis/decisions.csv").map((r) => [r.id, r]));
const positions = csv("analysis/positions.csv");
const options = csv("analysis/options.csv");
const glossaryAll = csv("analysis/glossary.csv");
const termSlug = (t) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const termTitle = (g) => (g.kind === "acronym" && g.full_name ? `${g.term}: ${g.full_name}` : g.term);
// The card for a term's page, wherever a link to it appears (Terms on this page, Related pages)
const termCard = (g) => ({
  kind: g.kind === "acronym" ? "Abbreviation" : "Term",
  icon: "term",
  title: termTitle(g),
  url: `/glossary/${termSlug(g.term)}/`,
  lines: [g.tooltip || clip(plain(g.definition), 160)],
});
// Every row, found in page text for "Terms on this page" and its term page's backlinks. An acronym matches in its
// own case or as its full name (pages usually write "State School Fund"); words match in any case
const wordRe = (w, flags) => new RegExp(`(^|[^\\w-])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`, flags);
const termRes = glossaryAll.map((g) => [
  g,
  g.kind === "acronym"
    ? [wordRe(g.term, ""), g.full_name && wordRe(g.full_name, "i")].filter(Boolean)
    : [wordRe(g.term, "i")],
]);

// ------------------------------------------------------------- entities (everything that gets a card)

const TITLE = { Governor: "Gov.", Senate: "Sen.", House: "Rep." };
const entities = {};
for (const p of people) {
  const seat = [p.party && p.district ? `${p.party}-District ${p.district}` : "", p.area].filter(Boolean).join(", ");
  entities[`person:${p.id}`] = {
    kind: "Person",
    icon: "person",
    title: `${TITLE[p.office] || ""} ${p.name}`.trim(),
    url: `/people/${p.id}/`,
    lines: [seat || p.office, p.role_2027 && `2027: ${p.role_2027}`].filter(Boolean),
    name: p.name,
    row: p,
  };
}
const topicFiles = fs
  .readdirSync(path.join(ROOT, "analysis/topics"))
  .filter((f) => f.endsWith(".md"))
  .sort();
for (const f of topicFiles) {
  const { data, content: text } = matter(read(`analysis/topics/${f}`));
  const summary = String(data.summary || "").trim();
  const h1 = (text.match(/^# (.+)$/m)?.[1] ?? f).trim();
  const lead = (text.split(/^## Analysis\s*$/m)[1] || text.split("\n\n")[1] || "").trim().split(/\n\s*\n/)[0];
  entities[`topic:${f.slice(0, -3)}`] = {
    kind: "Topic",
    icon: "topic",
    title: h1,
    url: `/topics/${f.slice(0, -3)}/`,
    lines: [summary || clip(plain(lead))],
    summary,
    text,
    seo: data.title?.trim(),
    description: data.description?.trim(),
    group: String(data.group || "").trim(),
  };
}
// Topics are grouped by the home page's three questions, from each topic's `group` front matter
const TOPIC_GROUPS = {
  "How much": "The State School Fund against the state's own estimates of need.",
  "How it's shared": "The funding formula, its weights and caps.",
  "What it buys": "Results, outcome targets and accountability.",
};
for (const f of topicFiles)
  if (!(entities[`topic:${f.slice(0, -3)}`].group in TOPIC_GROUPS))
    throw new Error(
      `topics/${f}: front matter needs \`group:\` set to one of: ${Object.keys(TOPIC_GROUPS).join("; ")}`,
    );
// Topic ids in the order the topic list shows them: by group, then by title without a leading "The"
const bare = (id) => entities[id].title.replace(/^The /, "");
const topicOrder = Object.keys(TOPIC_GROUPS).flatMap((g) =>
  topicFiles
    .map((f) => `topic:${f.slice(0, -3)}`)
    .filter((id) => entities[id].group === g)
    .sort((a, b) => bare(a).localeCompare(bare(b))),
);
// Guides walk through topics in order: each step is our own cited text linking its topic (adr/20261205-2242-guides-write-their-own-step-text.md)
const guideFiles = fs
  .readdirSync(path.join(ROOT, "analysis/guides"))
  .filter((f) => f.endsWith(".md"))
  .sort();
for (const f of guideFiles) {
  const { data, content: text } = matter(read(`analysis/guides/${f}`));
  const summary = String(data.summary || "").trim();
  entities[`guide:${f.slice(0, -3)}`] = {
    kind: "Guide",
    icon: "guide",
    title: (text.match(/^# (.+)$/m)?.[1] ?? f).trim(),
    url: `/guides/${f.slice(0, -3)}/`,
    lines: [summary],
    summary,
    text,
    topics: data.topics || [],
    seo: data.title?.trim(),
    description: data.description?.trim(),
  };
}
// Each row links to its term page on first use (a term of art in any case, its card showing the start of its definition).
// A label, a word this site gives its own meaning, gets no link in running text but still lists in Terms on this page.
for (const g of glossaryAll.filter((g) => g.kind !== "label"))
  entities[`term:${g.term}`] =
    g.kind === "acronym"
      ? {
          kind: "Abbreviation",
          icon: "term",
          title: g.full_name || g.term,
          url: `/glossary/${termSlug(g.term)}/`,
          lines: [g.tooltip],
          term: g.term,
          full: g.full_name, // its full name gets the card too, in any case
        }
      : {
          kind: "Term",
          icon: "term",
          title: g.term,
          url: `/glossary/${termSlug(g.term)}/`,
          lines: [g.tooltip || clip(plain(g.definition), 160)],
          term: g.term,
          ci: true,
        };

// ------------------------------------------------------------- visuals: analysis/visuals/<id>.json (adr/20261125-0411-visuals-as-derived-entities.md)

const dataRows = {}; // "data/<file>/<id>" -> row, for data files with an id column
for (const f of fs.readdirSync(path.join(ROOT, "analysis/data")).filter((f) => f.endsWith(".csv")))
  for (const r of csv(`analysis/data/${f}`)) if (r.id) dataRows[`data/${f.slice(0, -4)}/${r.id}`] = r;
const visuals = Object.fromEntries(
  fs
    .readdirSync(path.join(ROOT, "analysis/visuals"))
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(read(`analysis/visuals/${f}`)))
    .map((v) => [v.id, v]),
);
const DIAGRAMS = new Set(["flow", "steps", "conditions"]); // the rest are charts
for (const v of Object.values(visuals))
  entities[`visual:${v.id}`] = {
    kind: DIAGRAMS.has(v.kind) ? "Diagram" : "Chart",
    icon: DIAGRAMS.has(v.kind) ? "diagram" : "chart",
    title: v.title,
    url: `/visuals/${v.id}/`,
    lines: [v.description],
  };

// A row a visual points to: its value (as the row writes it, keeping its precision), unit, kind and citation.
// A bar may name its own `column` (adr/20261204-1511-per-bar-column.md); otherwise the visual's is used
function rowOf(v, ref, column = v.column) {
  const der = ref.startsWith("derived/");
  const r = der ? derived[ref.slice(8)] : dataRows[ref];
  if (!r) throw new Error(`analysis/visuals/${v.id}.json: no row ${ref}`);
  return der
    ? { value: r.value, unit: r.unit, kind: r.kind, cite: `[DER:${ref.slice(8)}]` }
    : { value: r[column], unit: r.unit || v.unit, cite: r.source }; // a steps visual's rows carry their own unit
}
// A bar's row: the row its `ref` points to, or, for a stacked bar with no `ref`, the sum of its parts' rows, used only to size the bar and never shown (adr/20261204-0600-stacked-bar-parts.md)
function barRow(v, b) {
  if (b.ref) return rowOf(v, b.ref, b.column);
  const vals = b.parts.map((x) => rowOf(v, x.ref, x.column ?? b.column).value);
  const dec = Math.max(...vals.map((x) => (String(x).split(".")[1] || "").length));
  return { value: vals.reduce((a, x) => a + Number(x), 0).toFixed(dec), unit: v.unit };
}
const thousands = (s) => s.replace(/^(-?\d+)/, (i) => i.replace(/\B(?=(\d{3})+(?!\d))/g, ","));
const money = (r) =>
  r.unit === "%"
    ? `${r.value}%`
    : `$${thousands(String(r.value))}${{ $M: " million", $B: " billion", $: "" }[r.unit] ?? ` ${r.unit}`}`; // unit "$": whole dollars
// On a bar and in the gridline note, whole dollars of $1 million or more read as millions ($184.9 million); the text
// version keeps money()'s exact figure. A gridline step is a round number, so it drops the decimal ($50 million)
// A row's value with thousands separators and the row's own decimals, for tables that name the unit once
const plainNum = (value) => {
  const d = (String(value).split(".")[1] || "").length;
  return Number(value).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
};
const barMoney = (r, step = false) =>
  r.unit === "$" && Math.abs(Number(r.value)) >= 1e6
    ? `$${(Number(r.value) / 1e6).toFixed(step ? 0 : 1)} million`
    : money(r);
// A Markdown link in a visual's text, [text](topics/<file>.md#anchor), as a link to that file's page. The visual is
// spliced into a page as HTML, so Page.render's own link handling doesn't reach it
const vizLinks = (s) =>
  s.replace(/\[([^\]]+)\]\(([\w./-]+\.md)(#[\w-]+)?\)/g, (_, text, ref, hash = "") => {
    if (!FILE_ENTITY[ref]) throw new Error(`a visual links to ${ref}, which has no page`);
    return `<a href="${entities[FILE_ENTITY[ref]].url}${hash}">${text}</a>`;
  });
const REF_RE = /\{((?:data|derived)\/[^}]+)\}/g;
// {data/...} and {derived/...} in a visual's text, filled from the rows so the file holds no numbers
const fill = (v, text) =>
  (text || "").replace(REF_RE, (_, ref) => {
    const [row, column] = ref.split(":"); // {data/<file>/<id>:<column>} reads that column
    return money(rowOf(v, row, column));
  });
// A steps visual's figure (adr/20261205-0547-worked-example-steps-from-data-rows.md): {ref:column|spec} in its text, in
// the row's own unit. The spec rounds to that many decimals (|0), shows dollars as millions (|M2) or drops the unit (|#);
// a negative figure gets a minus sign before the $ (−$41.75)
const STEP_REF = /\{((?:data|derived)\/[^}|:]+)(?::([\w-]+))?(?:\|([^}]*))?\}/g;
function figure(r, spec = "") {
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
const stepRefs = (text) => [...(text || "").matchAll(STEP_REF)];
const fillStep = (v, text) =>
  (text || "").replace(STEP_REF, (_, ref, column, spec) => figure(rowOf(v, ref, column || "value"), spec));
// Every text in a step, and the rows its bar points to
const stepTexts = (st) => [
  ...st.equation,
  ...st.rows.flatMap((r) => [r.label, ...(r.cells || [])]),
  ...(st.notes || []),
  st.bar?.label || "",
];
// A flow's groups (containers) and boxes, in reading order: rows top to bottom, groups left to right
const flowGroups = (v) => (v.rows || []).flatMap((r) => r.groups);
const flowBoxes = (v) => flowGroups(v).flatMap((g) => g.boxes);
// A conditions visual's boxes (adr/20261212-0739-conditions-visuals.md) and the rows its seat grids read
const condBoxes = (v) => (v.kind === "conditions" ? v.groups : []).flatMap((g) => g.boxes);
const condSeatRows = (v, b) => (b.seats ? [b.seats.total, b.seats.needed].map((ref) => rowOf(v, ref, "members")) : []);
const tagsIn = (s) => s.match(/\[(?:SRC|VID|NEWS|PPSARCH|DER):[^\]]+\]/g) || [];
// Every citation a visual rests on, in order, once
const visualTags = (v) => [
  ...new Set(
    [
      ...(v.bars || []).flatMap((b) =>
        [...(b.ref ? [b] : []), ...(b.parts || [])].map((x) => rowOf(v, x.ref, x.column ?? b.column).cite),
      ),
      ...(v.bars || []).map((b) => b.note || ""),
      ...(v.series || []).flatMap((x) => [
        ...lineRows(v, x)
          .filter(Boolean)
          .map((r) => r.cite),
        x.gap || "",
      ]),
      ...[
        v.total,
        ...(v.kind === "pie" ? v.groups : []).flatMap((g) => [g, ...g.slices].flatMap((x) => [x.ref, x.share])),
      ]
        .filter(Boolean)
        .map((ref) => rowOf(v, ref).cite),
      ...(v.notes || []),
      ...(v.markers || []).map((m) => m.note || ""),
      ...flowBoxes(v).map((b) => b.cite || ""),
      ...(v.arrows || []).map((a) => a.cite || ""),
      ...condBoxes(v).flatMap((b) => [b.cite || "", ...condSeatRows(v, b).map((r) => r.cite)]),
      ...condBoxes(v).flatMap((b) => [...(b.items || []), ...(b.note ? [b.note] : [])].map((i) => i.cite || "")),
      v.result?.cite || "",
      ...(v.steps || []).flatMap((st) => [
        st.cite,
        ...(st.notes || []),
        ...stepTexts(st)
          .flatMap(stepRefs)
          .map(([, ref, column]) => rowOf(v, ref, column || "value").cite),
        ...(st.bar?.parts || []).map((x) => rowOf(v, x.ref, "value").cite),
      ]),
      ...(v.table
        ? [
            v.table.cite,
            ...(v.table.notes || []),
            ...stepTexts({ equation: [], ...v.table })
              .flatMap(stepRefs)
              .map(([, ref, column]) => rowOf(v, ref, column || "value").cite),
          ]
        : []),
    ].flatMap(tagsIn),
  ),
];

// A flow's text version, generated from the same file so it can't disagree with the picture
function visualText(v) {
  const li = (items) => `<ul>${items.map((t) => `<li>${t}</li>`).join("")}</ul>`;
  if (v.kind === "conditions") {
    const open = (x) => (x.open ? ` (not yet confirmed: ${esc(x.open)})` : "");
    const box = (b) =>
      `${esc(b.label)}${b.seats ? ` (${esc(condSeatLine(condSeats(v, b)))})` : ""}${open(b)}` +
      (b.items ? `. One of: ${b.items.map((i) => esc(i.label) + open(i)).join("; ")}` : "") +
      (b.note ? `. ${esc(b.note.label)}` : "");
    return li([
      ...v.groups.map((g) => `${g.mode === "all" ? "All of these" : "At least one of these"}:${li(g.boxes.map(box))}`),
      ...(v.result ? [`Result: ${esc(v.result.label)}${open(v.result)}`] : []),
    ]);
  }
  const notes = v.notes?.length ? `<p>Notes:</p>${li(v.notes.map((n) => esc(plain(fill(v, n)))))}` : "";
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
                .map((a) => `to ${esc(box[a.to].label)}: ${esc(a.label)}${a.open ? ` (${esc(a.open)})` : ""}`);
              return `${esc(b.label)}${b.open ? ` (not yet confirmed: ${esc(b.open)})` : ""}${to.length ? li(to) : ""}`;
            }),
          ),
      ),
    ) + notes
  );
}

// Bars as a table drawn with our own CSS, from $0 (adr/20261202-2144-simpler-bar-charts.md). Each label says what kind of
// figure its bar is, so colour is never the only cue. Under it, one section is both the notes and the text version:
// each bar's label, value and note (a stacked bar's parts are listed under it), then the chart's notes; collapsed where the chart is embedded, open on its own page.
function barsHtml(v, here) {
  const max = Math.max(...v.bars.map((b) => Number(barRow(v, b).value)));
  // gridlines: a step of 1, 2 or 5 times a power of ten, at most nine lines, the scale ending on one
  const mag = 10 ** Math.floor(Math.log10(max / 9));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((x) => x >= max / 9);
  const top = Math.ceil(max / step) * step;
  const sw = (style) => `<span class="viz-swatch viz-swatch--${style}" aria-hidden="true"></span>`;
  const row = (b) => {
    const r = barRow(v, b);
    const style = b.style || "budgeted";
    const segs = (b.parts || [{ ref: b.ref }])
      .map(
        (x) =>
          `<span class="viz-seg viz-seg--${x.style || style}" style="flex:${Number(rowOf(v, x.ref, x.column ?? b.column).value)}"></span>`,
      )
      .join("");
    return (
      `<tr class="viz-row viz-row--${style}" style="--size:${(Number(r.value) / top).toFixed(4)}">` +
      `<th scope="row"><span class="viz-name">${esc(b.label).replace(/(\d)-(\d)/g, "$1\u2011$2")}</span></th><td>${b.ref ? `<span class="viz-value">${esc(barMoney(r))}</span>` : ""}` +
      `<span class="viz-track" aria-hidden="true"><span class="viz-bar${b.parts ? " viz-stack" : ""}">${segs}</span></span>` +
      (b.parts // hatched and dotted parts have no label of their own, so they're named here
        ? `<ul class="viz-parts">${b.parts.map((x) => `<li>${sw(x.style || style)}<span>${esc(x.label)}: ${esc(money(rowOf(v, x.ref, x.column ?? b.column)))}</span></li>`).join("")}</ul>`
        : "") +
      `</td></tr>`
    );
  };
  const list =
    `<ul class="viz-fn">${v.bars.map((b) => `<li><span class="viz-fn-bar">${esc(b.label)}${b.ref ? `: ${esc(money(rowOf(v, b.ref, b.column)))}` : ""}.</span>${b.parts ? ` Parts: ${b.parts.map((x) => `${esc(x.label)}, ${esc(money(rowOf(v, x.ref, x.column ?? b.column)))}`).join("; ")}.` : ""}${b.note ? ` ${vizLinks(esc(fill(v, b.note)))}` : ""}</li>`).join("")}</ul>` +
    (v.notes?.length
      ? `<ul class="viz-notes">${v.notes.map((n) => `<li>${vizLinks(esc(fill(v, n)))}</li>`).join("")}</ul>`
      : "");
  return (
    `<p class="viz-sub">${v.subtitle ? `${esc(v.subtitle)} ` : ""}Gridlines every ${esc(barMoney({ value: String(step), unit: v.unit }, true))}, from ${v.unit === "%" ? "0%" : "$0"}.</p>` +
    `<table class="viz-bars" style="--step:${(step / top).toFixed(4)}"><caption class="vh">${esc(v.title)}</caption><thead class="vh"><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead>` +
    `<tbody>${v.bars.map(row).join("")}</tbody></table>` +
    (here
      ? `<h3 class="viz-notes-title">Notes and text version</h3>${list}`
      : `<details class="viz-fns"><summary>Notes and text version</summary>${list}</details>`)
  ); // the rows' sources are listed on the chart's own page, under Sources
}

// A two-ring pie drawn with conic-gradient (adr/20261204-1509-pie-charts-with-our-own-css.md): groups inside (state and
// local), their slices outside. The picture is aria-hidden; the list beside it names every group and slice with its
// value, so it is both the key and the text version, and colour is never the only cue. Notes sit under it, collapsed
// where the chart is embedded
const PIE = [
  ["var(--deep)", "var(--blue)", "var(--pie-blue-3)", "var(--pie-blue-4)", "var(--pie-blue-5)"],
  ["var(--muted)", "var(--pie-slate-2)", "var(--pie-slate-3)", "var(--pie-slate-4)", "var(--pie-slate-5)"],
];
const PIE_INNER = ["var(--pie-blue-in)", "var(--pie-slate-in)"];
function pieHtml(v, here) {
  const val = (ref) => Number(rowOf(v, ref).value);
  // each ring is scaled to its own sum, so a rounding gap between the slices and their group doesn't open a hole
  const ring = (items) => {
    const sum = items.reduce((a, x) => a + x.n, 0);
    let at = 0;
    return items.map((x) => {
      const from = (at / sum) * 360;
      at += x.n;
      return { ...x, from, to: (at / sum) * 360 };
    });
  };
  // a white gap of up to 0.4deg at each edge, smaller on a slice too thin to keep its colour otherwise
  const gradient = (segs) =>
    `conic-gradient(${segs
      .map((x) => {
        const g = Math.min(0.4, (x.to - x.from) / 4);
        return `var(--white) ${x.from.toFixed(2)}deg ${(x.from + g).toFixed(2)}deg, ${x.col} 0 ${(x.to - g).toFixed(2)}deg, var(--white) 0 ${x.to.toFixed(2)}deg`;
      })
      .join(", ")})`;
  const outer = ring(v.groups.flatMap((g, i) => g.slices.map((x, j) => ({ n: val(x.ref), col: PIE[i][j] }))));
  const inner = ring(v.groups.map((g, i) => ({ n: val(g.ref), col: PIE_INNER[i], label: g.label })));
  const tag = (x) => {
    const a = (((x.from + x.to) / 2) * Math.PI) / 180;
    return `<span class="viz-pie-tag" style="left:${(50 + 15 * Math.sin(a)).toFixed(1)}%;top:${(50 - 15 * Math.cos(a)).toFixed(1)}%">${esc(x.label)}</span>`;
  };
  const sw = (col) => `<span class="viz-swatch" style="background:${col}" aria-hidden="true"></span>`;
  // a table: name, amount in the chart's unit (named once, in the header), share. A share is our derived row; under 0.1%
  // it would print as 0.0%, so it shows as <0.1%
  const num = (ref) => plainNum(rowOf(v, ref).value);
  const pct = (x) => {
    if (!x.share) return "";
    const n = Number(rowOf(v, x.share).value);
    return n ? `${n}%` : "&lt;0.1%";
  };
  const shared = v.groups.some((g) => g.share || g.slices.some((x) => x.share));
  const row = (cls, col, label, x) =>
    `<tr class="${cls}"><th scope="row"><span class="viz-pie-name">${col ? sw(col) : ""}<span>${esc(label)}</span></span></th>` +
    `<td>${num(x.ref ?? x)}</td>${shared ? `<td>${pct(x)}</td>` : ""}</tr>`;
  const key =
    `<div class="viz-pie-key"><table class="viz-pie-table"><thead><tr><th scope="col">Source</th>` +
    `<th scope="col">$ ${esc(v.unit)}</th>${shared ? `<th scope="col">Share</th>` : ""}</tr></thead>` +
    v.groups
      .map(
        (g, i) =>
          `<tbody>${row("viz-pie-group", PIE_INNER[i], g.label, g)}` +
          `${g.slices.map((x, j) => row("viz-pie-slice", PIE[i][j], x.label, x)).join("")}</tbody>`,
      )
      .join("") +
    (v.total ? `<tfoot>${row("viz-pie-total", "", "Total", v.total)}</tfoot>` : "") +
    `</table>${shared ? `<p class="viz-pie-note">Shares of the total are our calculation.</p>` : ""}</div>`;
  const notes = v.notes?.length
    ? `<ul class="viz-notes">${v.notes.map((n) => `<li>${vizLinks(esc(fill(v, n)))}</li>`).join("")}</ul>`
    : "";
  return (
    (v.subtitle ? `<p class="viz-sub">${esc(v.subtitle)}</p>` : "") +
    `<div class="viz-pie-wrap"><div class="viz-pie-disc" aria-hidden="true" style="background:${gradient(outer)}">` +
    `<div class="viz-pie-in" style="background:${gradient(inner)}"></div>${inner.map(tag).join("")}</div>${key}</div>` +
    (notes &&
      (here
        ? `<h3 class="viz-notes-title">Notes</h3>${notes}`
        : `<details class="viz-fns"><summary>Notes</summary>${notes}</details>`))
  );
}

// Lines over time (adr/20261205-1430-line-charts.md): one SVG stretched to the plot with strokes that keep their width;
// dots, value labels and x labels are HTML placed by percentage, so text keeps its size on a phone. Each line is named at
// its end with its last value and shows its first value at its start; a dash pattern is the second cue, colour the third.
// A null point is a gap: the line breaks. Hovering a dot shows its value where the chart is wide enough to aim at one.
// Under the plot, one section is the text version (a table of every value) and the notes
const LINE_H = 240; // the plot's height in px, at every width
const lineRows = (v, s) => s.points.map((ref) => (ref ? rowOf(v, ref, s.column) : null));
function lineHtml(v, here) {
  const n = v.x.length;
  const rows = v.series.map((s) => lineRows(v, s));
  const max = Math.max(
    ...rows
      .flat()
      .filter(Boolean)
      .map((r) => Number(r.value)),
  );
  // gridlines: a step of 1, 2 or 5 times a power of ten, at most six lines, the scale ending on one
  const mag = 10 ** Math.floor(Math.log10(max / 5));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((x) => x >= max / 5);
  const top = Math.ceil(max / step) * step;
  const X = (i) => (n === 1 ? 0 : (i / (n - 1)) * 100);
  const Y = (r) => (1 - Number(r.value) / top) * 100;
  const xLabel = (x) => esc(x).replace(/(\d)-(\d)/g, "$1‑$2");
  const grid = Array.from(
    { length: Math.round(top / step) + 1 },
    (_, k) => `<span class="viz-line-grid" style="top:${(100 - (k * step * 100) / top).toFixed(2)}%"></span>`,
  ).join("");
  const paths = rows
    .map((rs, j) => {
      let pen = false;
      const d = rs
        .map((r, i) => {
          const seg = r ? `${pen ? "L" : "M"}${(X(i) * 10).toFixed(1)} ${(Y(r) * 10).toFixed(1)}` : "";
          pen = Boolean(r);
          return seg;
        })
        .join("");
      return `<path class="viz-line-s${j + 1}" d="${d}"/>`;
    })
    .join("");
  // a dot's value opens left in the right third and below in the top quarter, so it stays inside the chart
  const dots = rows
    .map((rs, j) =>
      rs
        .map((r, i) =>
          r
            ? `<span class="viz-line-dot viz-line-s${j + 1}${X(i) > 66 ? " viz-line-dot--r" : ""}${Y(r) < 25 ? " viz-line-dot--low" : ""}" style="left:${X(i).toFixed(2)}%;top:${Y(r).toFixed(2)}%">` +
              `<span class="viz-line-tip">${esc(v.series[j].label)}, ${xLabel(v.x[i])}: ${esc(barMoney(r))}</span></span>`
            : "",
        )
        .join(""),
    )
    .join("");
  // Labels pushed apart so none overlap. The plot has a fixed height, so positions are in px; a label's height is
  // estimated from its words (about 12 characters fit a line of the end column) plus a line for its value
  const spread = (items, gap) => {
    items.sort((a, b) => a.y - b.y);
    const d = (a, b) => gap ?? (a.h + b.h) / 2 + 4;
    for (let i = 1; i < items.length; i++)
      items[i].y = Math.max(items[i].y, items[i - 1].y + d(items[i - 1], items[i]));
    for (let i = items.length - 1; i >= 0; i--)
      items[i].y = Math.min(items[i].y, i === items.length - 1 ? LINE_H : items[i + 1].y - d(items[i], items[i + 1]));
    return items;
  };
  const wrapped = (t) => {
    let lines = 1;
    let len = 0;
    for (const w of t.split(" ")) {
      if (len && len + w.length >= 12) [lines, len] = [lines + 1, 0];
      len += w.length + 1;
    }
    return lines;
  };
  const ends = rows.map((rs) => rs.findLastIndex(Boolean));
  const firsts = rows.map((rs) => rs.findIndex(Boolean));
  const endLabels = spread(
    rows.map((rs, j) => ({ j, y: (Y(rs[ends[j]]) / 100) * LINE_H, h: (wrapped(v.series[j].label) + 1) * 16 })),
  )
    .map(
      ({ j, y }) =>
        `<span class="viz-line-end" style="top:${y.toFixed(0)}px"><span class="viz-line-key viz-line-s${j + 1}"></span>` +
        `<span><b>${esc(v.series[j].label)}</b><br><span class="viz-line-v">${esc(barMoney(rows[j][ends[j]]))}</span></span></span>`,
    )
    .join("");
  // on a phone the names go in a key under the plot instead, so the plot gets the full width; each
  // last value names its year, since it no longer sits at its line's end
  const legend = rows
    .map(
      (rs, j) =>
        `<span class="viz-line-item"><span class="viz-line-key viz-line-s${j + 1}"></span>` +
        `<span><b>${esc(v.series[j].label)}</b> <span class="viz-line-v">${esc(barMoney(rs[ends[j]]))} in ${xLabel(v.x[ends[j]])}</span></span></span>`,
    )
    .join("");
  // a first value sits about 6-22px above its point; it's left out where it would cover another line's first point
  const firstY = (j) => (Y(rows[j][firsts[j]]) / 100) * LINE_H;
  const startLabels = spread(
    rows.map((_, j) => ({ j, y: firstY(j) })),
    17,
  )
    .filter(
      ({ j, y }) => !rows.some((_, k) => k !== j && firsts[k] === firsts[j] && firstY(k) > y - 26 && firstY(k) < y - 2),
    )
    .map(
      ({ j, y }) =>
        `<span class="viz-line-start" style="top:${y.toFixed(0)}px;left:${X(firsts[j]).toFixed(2)}%">${esc(barMoney(rows[j][firsts[j]]))}</span>`,
    )
    .join("");
  // x labels: at most about 11 at any width (every stride-th, none crowding
  // the first or last, which sit flush with the plot's edges); first, last and up to two
  // between at article width; first and last on a phone. Every point keeps its tick
  const stride = Math.ceil((n - 1) / 12);
  const every = stride * Math.ceil((n - 1) / 3 / stride);
  const xs = v.x
    .map((x, i) => {
      const cls =
        i === 0
          ? " viz-line-x-first"
          : i === n - 1
            ? " viz-line-x-last"
            : i % stride || i < stride * 1.5 || n - 1 - i < stride * 1.5
              ? " viz-line-x-tick"
              : i % every
                ? " viz-line-x-minor"
                : "";
      return `<span class="viz-line-x${cls}" style="left:${X(i).toFixed(2)}%">${xLabel(x)}</span>`;
    })
    .join("");
  // the unit is named once, above the table, so the columns fit a phone; whole dollars keep their $ and commas
  const named = rows.flat().find(Boolean).unit !== "$";
  const unitWords = (u) => ({ $M: "$ million", $B: "$ billion", "%": "percent" })[u] ?? `$ ${u}`;
  const cell = (r) => (named ? plainNum(r.value) : money(r));
  const table =
    (named ? `<p class="viz-pie-note">Figures in ${esc(unitWords(rows.flat().find(Boolean).unit))}.</p>` : "") +
    `<table class="viz-line-table"><caption class="vh">${esc(v.title)}</caption><thead><tr><th scope="col">${esc(v.x_label)}</th>` +
    `${v.series.map((s) => `<th scope="col">${esc(s.label)}</th>`).join("")}</tr></thead><tbody>` +
    v.x
      .map(
        (x, i) =>
          `<tr><th scope="row">${esc(x)}</th>${rows.map((rs) => `<td>${rs[i] ? esc(cell(rs[i])) : "no figure"}</td>`).join("")}</tr>`,
      )
      .join("") +
    `</tbody></table>`;
  // Event markers (adr/20261206-2223-line-chart-event-markers.md): a dashed line at an x label, its label in a row of
  // its own above the plot so labels never cover a line or each other; the text version lists each with its note
  const marks = (v.markers || []).map((m, k) => ({ ...m, k, at: X(v.x.indexOf(m.x)) }));
  const MARK_H = 18;
  const markRow = marks.length
    ? `<div class="viz-line-evs" aria-hidden="true" style="height:${marks.length * MARK_H}px">${marks
        .map(
          (m) =>
            `<span class="viz-line-ev${m.at > 60 ? " viz-line-ev--r" : ""}" style="left:${m.at.toFixed(2)}%;top:${m.k * MARK_H}px">${esc(m.label)}</span>`,
        )
        .join("")}</div>`
    : "";
  const markLines = marks.map((m) => `<span class="viz-line-evline" style="left:${m.at.toFixed(2)}%"></span>`).join("");
  const notes = [
    ...marks.map((m) => `Marker at ${xLabel(m.x)}, ${esc(m.label)}: ${vizLinks(esc(fill(v, m.note)))}`),
    ...v.series.filter((s) => s.gap).map((s) => `${esc(s.label)}: ${vizLinks(esc(fill(v, s.gap)))}`),
    ...(v.notes || []).map((t) => vizLinks(esc(fill(v, t)))),
  ];
  const list = table + (notes.length ? `<ul class="viz-notes">${notes.map((t) => `<li>${t}</li>`).join("")}</ul>` : "");
  return (
    `<p class="viz-sub">${v.subtitle ? `${esc(v.subtitle)} ` : ""}Gridlines every ${esc(barMoney({ value: String(step), unit: v.unit }, true))}, from ${v.unit === "%" ? "0%" : "$0"}.</p>` +
    `<div class="viz-line-wrap">${markRow}<div class="viz-line-plot" style="height:${LINE_H}px">${grid}${markLines}` +
    `<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">${paths}</svg>` +
    `<div class="viz-line-marks" aria-hidden="true">${dots}${startLabels}</div><div class="viz-line-ends" aria-hidden="true">${endLabels}</div></div>` +
    `<div class="viz-line-xs" aria-hidden="true">${xs}</div><div class="viz-line-legend" aria-hidden="true">${legend}</div></div>` +
    (here
      ? `<h3 class="viz-notes-title">Notes and text version</h3>${list}`
      : `<details class="viz-fns"><summary>Notes and text version</summary>${list}</details>`)
  );
}

// Each step with its citations, as a list under the diagram on its own page
function flowSteps(v) {
  const box = Object.fromEntries(flowBoxes(v).map((b) => [b.id, b]));
  const goes = (b) =>
    v.arrows
      .filter((a) => a.from === b.id)
      .map(
        (a) =>
          `<li${a.open ? ' class="open"' : ""}><span aria-hidden="true">→ </span>` +
          `<a href="#${v.id}-${a.to}">${esc(box[a.to].label)}</a>: ${esc(a.label)} ${a.cite || `<em>(${esc(a.open)})</em>`}</li>`,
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
function flowSvg(v) {
  const W = 760,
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
      const bw = Math.min(200, (w - 2 * PAD - GAP * (g.boxes.length - 1)) / g.boxes.length);
      const lines = g.boxes.map((b) => wrap(b.label, bw));
      const bh = 14 + LH * Math.max(...lines.map((l) => l.length));
      let bx = x + (w - (g.boxes.length * bw + GAP * (g.boxes.length - 1))) / 2;
      g.boxes.forEach((b, i) => {
        at[b.id] = { x: bx, y: y + TOP, w: bw, h: bh, lines: lines[i], open: !!b.open };
        bx += bw + GAP;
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
    ins = {};
  for (const a of v.arrows) {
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
    } else {
      const x1 = spread(outs[a.from], a, s.x, s.w),
        y1 = s.y + s.h,
        x2 = spread(ins[a.to], a, t.x, t.w),
        y2 = t.y - 3,
        mid = (y1 + y2) / 2;
      d = `M${x1.toFixed(1)} ${y1}C${x1.toFixed(1)} ${mid} ${x2.toFixed(1)} ${mid} ${x2.toFixed(1)} ${y2}`;
    }
    return `<path class="fs-arrow${a.open ? " open" : ""}" d="${d}" marker-end="url(#${v.id}-head)"/>`;
  });
  const n = (x) => +x.toFixed(1);
  return (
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
    `</svg></div>`
  );
}

// A worked example in steps (adr/20261205-0547-worked-example-steps-from-data-rows.md): each step an equation in boxes,
// then the example district's figures as a calculation table, one labelled operation per row with the result in bold.
// Plain HTML, so it reflows on phones and screen readers read the tables; every figure is filled from a row
const STEP_OPS = new Set(["+", "−", "×", "="]);
function stepsHtml(v, here) {
  const f = (t) => vizLinks(esc(fillStep(v, t)));
  // an operator stays on the line of the box after it when the equation wraps
  const eq = (items) =>
    `<p class="steps-eq">${items
      .map((t, i) => {
        const box = `<span class="steps-box${i === items.length - 1 ? " out" : ""}">${f(t)}</span>`;
        return STEP_OPS.has(t)
          ? null
          : STEP_OPS.has(items[i - 1])
            ? `<span class="steps-pair"><span class="steps-op">${items[i - 1]}</span> ${box}</span>`
            : box;
      })
      .filter(Boolean)
      .join(" ")}</p>`;
  const table = (st) => {
    const head = st.head || ["Step", "Amount"];
    const row = (r) =>
      `<tr${r.style ? ` class="steps-${r.style}"` : ""}><th scope="row">${f(r.label)}</th>` +
      (r.pending
        ? `<td class="steps-na" colspan="${head.length - 1}">${esc(r.pending)}</td>`
        : r.cells.map((c) => `<td>${f(c)}</td>`).join("")) +
      `</tr>`;
    return (
      `<table class="steps-table${st.head ? " steps-cols" : ""}"><thead${st.head ? "" : ' class="vh"'}><tr>` +
      head
        .map((h, i) => `<th scope="col">${i || !st.head ? esc(h) : `<span class="vh">${esc(h)}</span>`}</th>`)
        .join("") +
      `</tr></thead><tbody>${st.rows.map(row).join("")}</tbody></table>`
    );
  };
  // the step's own citation and those of the rows its table and equation show; notes carry their own
  const src = (st) => {
    const tags = [
      ...new Set(
        [
          st.cite,
          ...[...(st.equation || []), ...st.rows.flatMap((r) => [r.label, ...(r.cells || [])])]
            .flatMap(stepRefs)
            .map(([, ref, column]) => rowOf(v, ref, column || "value").cite),
        ].flatMap(tagsIn),
      ),
    ];
    return `<p class="steps-src">Sources: ${tags.join(" ")}</p>`;
  };
  const bar = (b) => {
    const parts = b.parts.map((x) => ({ label: x.label, r: rowOf(v, x.ref, "value") }));
    const label = esc(fillStep(v, b.label));
    return (
      `<div class="steps-split"><div class="steps-bar" role="img" aria-label="${label}: ${parts.map((x) => `${esc(x.label)} ${esc(figure(x.r, "M2"))}`).join(", ")}">` +
      parts
        .map(
          (x, i) =>
            `<span class="steps-seg steps-seg--${i}" style="flex:${Number(x.r.value)}">${esc(x.label)} ${esc(figure(x.r, "M2").replace(" million", "M"))}</span>`,
        )
        .join("") +
      `</div><p class="steps-key">${label}</p></div>`
    );
  };
  return (
    (v.subtitle ? `<p class="viz-sub">${esc(v.subtitle)}</p>` : "") +
    `<ol class="steps">${v.steps
      .map(
        (st, i) =>
          `<li class="steps-step"><h3 class="steps-title"><span class="steps-n" aria-hidden="true">${i + 1}</span>${esc(st.title)}</h3>${eq(st.equation)}` +
          `<div class="steps-ex"><p class="steps-k">${esc(st.example)}</p>${table(st)}${(st.notes || []).map((n) => `<p class="steps-note">${f(n)}</p>`).join("")}${here ? src(st) : ""}</div>` +
          `${st.bar ? bar(st.bar) : ""}</li>`,
      )
      .join("")}</ol>` +
    (v.table // a reference table for every district, collapsed under the steps
      ? `<details class="viz-fns steps-more"><summary>${esc(v.table.summary)}</summary>${table(v.table)}${(v.table.notes || []).map((n) => `<p class="steps-note">${f(n)}</p>`).join("")}${here ? src(v.table) : ""}</details>`
      : "")
  );
}

// A rule's conditions (adr/20261212-0739-conditions-visuals.md): groups of cards, each group "All of these" or "At least one of
// these", joined by "and"; cards of an "any" group are joined by "or". A box may list items ("One of:"), add a cited note and draw a seat grid
// from two rows: seats needed out of seats total, one plain element per seat. The joining words are real text
const condSeats = (v, b) => {
  const [total, needed] = condSeatRows(v, b).map((r) => Number(r.value));
  return { total, needed, chamber: dataRows[b.seats.total].chamber };
};
const condSeatLine = (s) => `${s.needed} of ${s.total} members, if every seat is filled`;
function conditionsHtml(v, here) {
  const cite = (x) => (here && x.cite ? ` ${x.cite}` : "");
  const card = (b) => {
    const s = b.seats && condSeats(v, b);
    const seatCites =
      b.seats && here
        ? ` ${condSeatRows(v, b)
            .map((r) => r.cite)
            .join(" ")}`
        : "";
    return (
      `<div class="cond-card${b.open ? " open" : ""}"><p class="cond-label">${b.icon ? icon(b.icon, "i cond-i") : ""}${esc(b.label)}${cite(b)}</p>` +
      (b.open ? `<p class="flow-open">Not yet confirmed: ${esc(b.open)}</p>` : "") +
      (s
        ? `<p class="cond-n">${esc(condSeatLine(s))}${seatCites}</p>` +
          `<div class="cond-seats" role="img" aria-label="${s.needed} of ${s.total} ${esc(s.chamber)} members needed, if every seat is filled">` +
          Array.from(
            { length: s.total },
            (_, i) => `<span class="cond-seat${i < s.needed ? " on" : ""}" aria-hidden="true"></span>`,
          ).join("") +
          `</div>`
        : "") +
      (b.items
        ? `<p class="cond-one">One of:</p><ul class="cond-items">${b.items.map((i) => `<li${i.open ? ' class="open"' : ""}>${esc(i.label)}${i.open ? ` <span class="flow-open">Not yet confirmed: ${esc(i.open)}</span>` : cite(i)}</li>`).join("")}</ul>`
        : "") +
      (b.note ? `<p class="cond-note">${esc(b.note.label)}${cite(b.note)}</p>` : "") +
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
  const text = visualText(v);
  return (
    groups +
    (v.result
      ? `<p class="cond-arrow"><span aria-hidden="true">\u2193</span><span class="vh">Then</span></p><div class="cond-result${v.result.open ? " open" : ""}"><p class="cond-label">${v.result.icon ? icon(v.result.icon, "i cond-i") : ""}${esc(v.result.label)}${cite(v.result)}</p>${v.result.open ? `<p class="flow-open">Not yet confirmed: ${esc(v.result.open)}</p>` : ""}</div>`
      : "") +
    (here
      ? `<h3 class="viz-notes-title">Text version</h3>${text}`
      : `<details class="viz-fns"><summary>Text version</summary>${text}</details>`)
  );
}

// One visual, its citation tags left raw for Page.render to turn into chips. On its own page (`here`) it carries its
// notes and every citation; embedded elsewhere it shows neither and links to that page, so the picture stays readable
function visualHtml(id, here) {
  const v = visuals[id];
  if (!v) throw new Error(`no visual ${id} (analysis/visuals/${id}.json)`);
  const body = {
    bars: (v) => barsHtml(v, here),
    pie: (v) => pieHtml(v, here),
    line: (v) => lineHtml(v, here),
    flow: (v) => flowSvg(v) + (here ? flowSteps(v) : ""),
    steps: (v) => stepsHtml(v, here),
    conditions: (v) => conditionsHtml(v, here),
  }[v.kind];
  if (!body) throw new Error(`analysis/visuals/${id}.json: unknown kind ${v.kind}`);
  const html = here ? body(v) : body(v).replace(/ ?\[(?:SRC|VID|NEWS|PPSARCH|DER):[^\]]+\]/g, "");
  return (
    `<figure class="box chart viz viz-${v.kind}"${here ? ` aria-label="${esc(v.title)}"` : ""}>${here ? "" : `<figcaption class="chart-title">${esc(v.title)}</figcaption>`}${html}` +
    (here && v.notes?.length && v.kind === "flow" // a chart's notes are in its own list
      ? `<h3 class="viz-notes-title">Notes</h3><ul class="viz-notes">${v.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`
      : "") +
    (here || v.kind !== "flow" // a flow's page lists each step; a steps visual is its own text version; a chart's labels and notes are its text version
      ? ""
      : `<details class="viz-text"><summary>Text version</summary>${visualText(v)}</details>`) +
    (here
      ? ""
      : `<p class="chart-src"><a href="/visuals/${id}/">Sources${v.notes?.length && v.kind === "flow" ? " and notes" : ""} for this ${DIAGRAMS.has(v.kind) ? "diagram" : "chart"}</a></p>`) +
    `</figure>`
  );
}

// A card for one citation chip; built per chip because the page number differs
function citeCard(kind, body) {
  body = body.trim();
  if (kind === "SRC") {
    const [, p, page] = body.match(/^(.*?)(?:\s+p\.(\d+)(?:-\d+)?)?$/);
    const s = srcInfo[p] || {};
    const base = s.url || `${BLOB}sources/${p}`;
    const url = base + (page && p.toLowerCase().endsWith(".pdf") ? `#page=${page}` : "");
    return {
      kind: "Document",
      title: s.title || path.basename(p),
      url,
      external: true,
      lines: [meta(s.url, [s.date && `Dated ${s.date}`, page && `cited at page ${page}`])],
      also: { label: "Archived copy", url: s.copy || `${BLOB}sources/${p}` },
      icon: "doc",
      chip: `${shortTitle(s.title || path.basename(p))}${page ? `, p.${page}` : ""}`,
      cls: "src",
    };
  }
  if (kind === "NEWS") {
    const r = news[body] || {};
    return {
      kind: "News report",
      title: r.title || body,
      url: r.url,
      external: true,
      lines: [[r.outlet, r.date].filter(Boolean).join(", ")],
      icon: "news",
      chip: `${(r.outlet || "news").split("/")[0]}`,
      cls: "news",
    };
  }
  if (kind === "DER") {
    const r = derived[body] || {};
    const est = r.kind === "est";
    return {
      kind: est ? "Our estimate" : "Our calculation",
      title: r.label || body,
      external: true,
      url: `${BLOB}analysis/derived/${body.split("/")[0]}.csv`,
      lines: [r.method && `Method: ${r.method}`, r.assumptions && `Assumes: ${r.assumptions}`].filter(Boolean),
      icon: "calc",
      chip: est ? "estimate" : "sum",
      sr: "our&nbsp;", // a plain space would collapse and copy as "ourestimate"; read aloud, not shown: the chip stays short, the card says "Our estimate"
      cls: "der",
    };
  }
  if (kind === "PPSARCH")
    return {
      kind: "Other archive",
      title: "Portland Public Schools research archive",
      url: "https://github.com/timaelliott/save-our-schools",
      external: true,
      lines: [body],
      icon: "archive",
      chip: "PPS archive",
      cls: "pps",
    };
  const [p, ts] = body.split("@");
  const file = Object.keys(srcInfo).find((k) => k.startsWith(`${p}.`)); // VID paths leave out the extension
  const s = srcInfo[file] || {};
  const sec = ts ? ts.split(":").reduce((a, n) => a * 60 + Number(n), 0) : 0;
  // YouTube opens at the cited second; other players can't be linked to a time
  const at = ts && /youtube\.com|youtu\.be/.test(s.url || "") ? `${s.url.includes("?") ? "&" : "?"}t=${sec}` : "";
  return {
    kind: "Recording",
    title: s.title || path.basename(p),
    url: s.url ? s.url + at : null,
    external: true,
    lines: [meta(s.url, [s.date && `Dated ${s.date}`, ts && `cited at ${ts}`])],
    also: file ? { label: "Archived copy", url: s.copy || `${BLOB}sources/${file}` } : undefined,
    icon: "video",
    chip: `${shortTitle(s.title || "Recording")}${ts ? `, ${ts}` : ""}`,
    cls: "vid",
  };
}

// A card's source line: the publisher's domain, then date and place cited
function meta(url, parts) {
  const host = url ? new URL(url).hostname.replace(/^www\./, "") : "";
  return [host, parts.filter(Boolean).join(", ")].filter(Boolean).join(" · ");
}

function shortTitle(t) {
  t = t.split(" (")[0];
  const head = t.split(": ")[0];
  t = head.length >= 8 ? head : t;
  return t.length <= 48 ? t : `${t.slice(0, 46).replace(/\s+\S*$/, "")}…`;
}

// ------------------------------------------------------------- page rendering

// Analysis file path -> entity id, for backticked references like `people/kotek.md#esf`
const FILE_ENTITY = Object.fromEntries([
  ...people.map((p) => [`people/${p.id}.md`, `person:${p.id}`]),
  ...topicFiles.map((f) => [`topics/${f}`, `topic:${f.slice(0, -3)}`]),
  ...guideFiles.map((f) => [`guides/${f}`, `guide:${f.slice(0, -3)}`]),
]);
// Files with a page of their own that isn't a topic or person: [link text, where it goes]
const LINKS = {
  "decisions.md": ["what's being decided", "/decisions/"],
  "decisions.csv": ["what's being decided", "/decisions/"],
  "options.csv": ["what's being decided", "/decisions/"],
  "positions.csv": ["what's being decided", "/decisions/"],
  "timeline.md": ["timeline", "/timeline/"],
  "START.md": ["start here", "/"],
  "promises.csv": ["promises tracker", "/promises/"],
  "people/quotes_all.jsonl": ["what they've said", "/quotes/"],
  "questions.csv": ["questions", "/questions/"],
  "people/people.csv": ["who decides", "/who-decides/"],
  "updates.csv": ["what's new", "/updates/"],
  "about.md": ["about this site", "/about/"],
  "glossary.csv": ["glossary", "/glossary/"],
  "data/qem_gap.csv": ["the numbers", "/numbers/"],
  "data/ssf_history.csv": ["the numbers", "/numbers/"],
  "data/reserves.csv": ["the numbers", "/numbers/"],
};
// Plain Markdown links in website/about.md name pages by their old MkDocs file names
const PAGE_FILES = {
  "numbers.md": "/numbers/",
  "quotes.md": "/quotes/",
  "promises.md": "/promises/",
  "sources.md": "/sources/",
  "updates.md": "/updates/",
  "questions.md": "/questions/",
  "who-decides.md": "/who-decides/",
  "glossary.md": "/glossary/",
};

class Page {
  constructor(id, url, title) {
    Object.assign(this, { id, url, title, refs: new Set(), terms: new Set(), cards: {} });
  }

  card(id, data) {
    this.cards[id] = data;
    return id;
  }

  // A citation chip and its card
  chip(id, c) {
    this.card(id, c);
    // Icon only: the name is read aloud and shown in the card, not printed in the text
    const name =
      c.label || [`${c.sr ? "our " : ""}${c.chip}`, c.kind === "News report" && c.title].filter(Boolean).join(": ");
    const attrs = `class="cite cite-${c.cls}" data-card="${esc(id)}" aria-label="${esc(name)}"`;
    const inner = `${icon(c.icon)}${c.count ? `<span class="cite-n" aria-hidden="true">${c.count}</span>` : ""}`;
    return c.url
      ? `<a ${attrs} href="${esc(c.url)}" target="_blank" rel="noopener">${inner}</a>`
      : `<button type="button" ${attrs}>${inner}</button>`;
  }

  // Markdown with our conventions -> HTML
  render(text, srcFile) {
    text = text.replace(/<!-- site: visual ([\w-]+) -->/g, (_, id) => {
      this.refs.add(`visual:${id}`);
      return visualHtml(id, this.id === `visual:${id}`);
    });
    text = text.replace(/`([\w./-]+\.(?:md|csv|jsonl))(#[\w-]+)?`/g, (m, ref, anchor = "") => {
      const key = path.posix.normalize(path.posix.join(path.posix.dirname(srcFile), ref));
      const ent = FILE_ENTITY[key] || FILE_ENTITY[ref];
      if (ent) return `[${entities[ent].title}](${entities[ent].url}${anchor})`;
      const link = LINKS[key] || LINKS[ref];
      return link ? `[${link[0]}](${link[1]}${anchor})` : m;
    });
    // Plain Markdown links to those files, e.g. [About this site](about.md) or [Who decides](people/people.csv)
    text = text.replace(/\]\(([\w./-]+\.(?:md|csv))(#[\w-]+)?\)/g, (_, ref, anchor = "") => {
      const ent = FILE_ENTITY[ref] || FILE_ENTITY[`topics/${ref}`];
      const url = ent ? entities[ent].url : LINKS[ref]?.[1] || PAGE_FILES[ref];
      if (!url) throw new Error(`${srcFile}: link to ${ref} has no page`);
      return `](${url}${anchor})`;
    });
    text = text.replace(/\[\[([\w:-]+)\]\]/g, (_, ref) => {
      const id = entities[ref] ? ref : `person:${ref}`;
      if (!entities[id]) throw new Error(`${srcFile}: unknown link [[${ref}]]`);
      return `[${entities[id].title}](${entities[id].url})`;
    });
    text = markAnalysis(text);
    // A run of back-to-back citation tags renders as one chip whose card lists each source; pages of one document
    // share an entry. The source text keeps one tag per claim and page for the checks.
    const TAG = /\[(SRC|VID|NEWS|PPSARCH|DER):([^\]]+)\]/g;
    text = text.replace(
      /(\[(?:SRC|VID|NEWS|PPSARCH|DER):[^\]]+\](?:\s+\[(?:SRC|VID|NEWS|PPSARCH|DER):[^\]]+\])*)([.,;:!?)]+)?/g,
      (_, run, punct) => {
        // the punctuation after a chip stays on its line, so a comma can't wrap to the start of the next one
        const chip = renderRun.call(this, run);
        return punct ? `<span class="cite-w">${chip}${punct}</span>` : chip;
      },
    );
    return this.linkMentions(md.render(text));
    function renderRun(run) {
      const entries = [];
      for (const [, kind, raw] of run.matchAll(TAG)) {
        const body = raw.trim();
        const [, p, page] = kind === "SRC" ? body.match(/^(.*?)(?:\s+p\.(\d+(?:-\d+)?))?$/) : [undefined, body];
        const last = entries.at(-1);
        if (kind === "SRC" && last?.kind === "SRC" && last.p === p && page && last.pages[0]) {
          if (!last.pages.includes(page)) last.pages.push(page);
        } else if (!entries.some((e) => e.kind === kind && e.body === body))
          entries.push({ kind, body, p, pages: [page] });
      }
      const cards = entries.map(({ kind, body, p, pages }) => {
        const c = citeCard(kind, body);
        if (pages.length < 2) return c;
        const list = new Intl.ListFormat("en-GB").format(pages);
        return Object.assign(c, {
          chip: `${shortTitle(c.title)}, pp.${pages.join(", ")}`,
          label: `${shortTitle(c.title)}, pages ${list}`,
          lines: [meta(srcInfo[p]?.url, [srcInfo[p]?.date && `Dated ${srcInfo[p].date}`, `cited at pages ${list}`])],
          pages: pages.map((page) => ({ page, url: citeCard("SRC", `${p} p.${page}`).url })),
        });
      });
      const id = `cite:${entries.map((e) => `${e.kind}:${e.p || e.body}${e.pages[0] ? ` p.${e.pages.join(",")}` : ""}`).join("|")}`;
      if (cards.length === 1) return this.chip(id, cards[0]);
      const same = cards.every((c) => c.cls === cards[0].cls);
      // Our own figures say which kind they are, so a sum and an estimate with similar titles stay apart
      for (const c of cards) if (c.cls === "der") c.title = `${c.chip === "estimate" ? "Estimate" : "Sum"}: ${c.title}`;
      return this.chip(id, {
        kind: `${cards.length} sources`,
        title: "",
        lines: [],
        items: cards.map(({ kind, title, url, lines, pages, also }) => ({ kind, title, url, lines, pages, also })),
        icon: same ? cards[0].icon : "stack",
        cls: same ? cards[0].cls : "src",
        count: cards.length,
        label: `${cards.length} sources: ${cards.map((c) => c.label || c.title).join("; ")}`,
      });
    }
  }

  // Cards on existing entity links; first mention of each person and abbreviation gets a link or <abbr>
  linkMentions(html) {
    this.seen = this.seen || new Set([this.id]); // first mention per page, across every render call
    const seen = this.seen;
    html = html.replace(/<a href="(\/[^"#]*)(#[^"]*)?"/g, (m, url, anchor = "") => {
      const id = Object.keys(entities).find((k) => entities[k].url === url);
      if (!id) return m;
      seen.add(id);
      this.refs.add(id);
      this.card(id, entities[id]);
      return `<a href="${url}${anchor}" data-card="${id}"`;
    });
    // One pass per text run, longest name first: "QEM gap" wins over "QEM", and inserted markup is never rescanned
    const words = Object.entries(entities).flatMap(([id, e]) =>
      [
        [e.name || e.term, e.ci],
        [e.full, true],
      ]
        .filter(([w]) => w)
        .map(([w, ci]) => [w, ci, id, e]),
    );
    words.sort(([a], [b]) => b.length - a.length);
    const byWord = new Map();
    for (const [w, ci, id, e] of words) {
      const k = ci ? w.toLowerCase() : w;
      if (w !== e.full || !byWord.has(k)) byWord.set(k, [id, e, ci]); // a row's own term beats another row's full name
    }
    const any = new RegExp(
      `(^|[^\\w-])(${words.map(([w]) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\w-])`,
      "gi",
    );
    const parts = html.split(/(<[^>]+>)/);
    let skip = 0; // inside <a>, <code>, headings, <abbr> or an <svg> (a link there would break the drawing's text)
    // inside an aria-hidden element (a chart's tooltips and labels) a link would be focusable but hidden: skip it too.
    // The hidden element's own tag is counted, so its nested tags of the same name don't end it early
    let hidden = null;
    let hiddenDepth = 0;
    for (let i = 0; i < parts.length; i++) {
      const t = parts[i];
      if (t.startsWith("<")) {
        if (/^<(a|code|h[1-6]|abbr|script|svg)[\s>]/.test(t)) skip++;
        else if (/^<\/(a|code|h[1-6]|abbr|script|svg)>/.test(t)) skip--;
        const open = t.match(/^<([a-z][a-z0-9]*)[\s>]/);
        const close = t.match(/^<\/([a-z][a-z0-9]*)>/);
        if (!hidden && open && !t.endsWith("/>") && /\saria-hidden="true"/.test(t))
          [hidden, hiddenDepth] = [open[1], 1];
        else if (hidden && open?.[1] === hidden && !t.endsWith("/>")) hiddenDepth++;
        else if (hidden && close?.[1] === hidden && --hiddenDepth === 0) hidden = null;
        continue;
      }
      if (skip || hidden) continue;
      for (const [g, res] of termRes) {
        const id = `glossary:${termSlug(g.term)}`;
        if (id !== this.id && !this.terms.has(g) && res.some((re) => re.test(parts[i]))) {
          this.terms.add(g);
          this.refs.add(id);
        }
      }
      parts[i] = parts[i].replace(any, (m, pre, w) => {
        const ci = byWord.get(w.toLowerCase());
        const [id, e] = byWord.get(w) || (ci?.[2] ? ci : []); // names and acronyms match only in their own case
        if (!id || seen.has(id)) return m;
        seen.add(id);
        this.card(id, e);
        this.refs.add(id);
        return `${pre}<a${e.term ? ' class="gl"' : ""} href="${e.url}" data-card="${id}">${w}</a>`;
      });
    }
    return parts.join("");
  }
}

// Box whole "Analysis:" paragraphs, tag inline ones, both as "Our analysis"
function markAnalysis(text) {
  const blocks = [];
  let cur = [];
  for (const line of text.split("\n")) {
    const starts = /^(\s*)(- |\d+\. |\||#|>)/.test(line) && !line.startsWith("  ");
    if (!line.trim() || (starts && cur.length)) {
      if (cur.length) blocks.push(cur.join("\n"));
      cur = [];
      if (!line.trim()) {
        blocks.push(line);
        continue;
      }
    }
    cur.push(line);
  }
  if (cur.length) blocks.push(cur.join("\n"));
  return blocks
    .map((b) => {
      if (b.startsWith("Analysis:")) {
        const body = b.slice(9).trim();
        return `<aside class="analysis">\n\n**Our analysis:** ${body}\n\n</aside>`;
      }
      if (b.includes("Analysis:") && !/^\s*[|#]/.test(b)) {
        const i = b.indexOf("Analysis:");
        return (
          b.slice(0, i) +
          '<span class="analysis"><strong>Our analysis:</strong> ' +
          b.slice(i + 9).trimStart() +
          "</span>"
        );
      }
      return b;
    })
    .join("\n");
}

const table = (head, rows) =>
  `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
    .join("")}</tbody></table>`;

// Derived figures as number tiles when there are at most 4 rows with short values; otherwise the table stays
function numberTiles(text) {
  return text.replace(/(^## Derived figures\s*\n)([\s\S]*?)(?=^## |(?![\s\S]))/m, (all, h, sec) => {
    const lines = sec.split("\n").filter((l) => l.startsWith("|"));
    if (lines.length < 3) return all;
    const cells = (l) =>
      l
        .replace(/^\||\|\s*$/g, "")
        .split("|")
        .map((c) => c.trim());
    const head = cells(lines[0]).map((c) => c.toLowerCase());
    const rows = lines.slice(2).map(cells);
    const v = head.indexOf("value");
    const tag = (r) => r.find((c) => c.includes("[DER:"));
    if (v < 1 || rows.length > 4 || rows.some((r) => !r[v] || r[v].length > 16 || !tag(r))) return all;
    const tiles = rows.map(
      (r) =>
        `<li class="tile"><span class="tile-value">${esc(r[v])}</span><span class="vh">: </span><span class="tile-label">${md.renderInline(r[0])}</span> ${tag(r)}</li>`,
    );
    const table = sec.slice(sec.indexOf(lines[0]), sec.indexOf(lines.at(-1)) + lines.at(-1).length);
    return h + sec.replace(table, `<ul class="tiles">${tiles.join("")}</ul>`);
  });
}

// A page's icon in Related pages and its card: its entity's, else by page (glossary:<term> counts as glossary);
// lists without a kind of their own (numbers, timeline, updates, quotes, about) keep the bookmark
const PAGE_ICON = {
  glossary: "term",
  questions: "question",
  decisions: "decision",
  guides: "guide",
  visuals: "chart",
  who: "person",
  tool: "calc",
};
const pageIcon = (id) => entities[id]?.icon || PAGE_ICON[id.split(":")[0]] || "topic";

// The topic file's sections as cards; ids stay the same, headings say what each one is

const SECTIONS = {
  analysis: ["box-analysis", "think", "Our analysis", "Our interpretation, not a source"],
  "what-the-sources-say": ["box-docs", "doc", "What the documents say"],
  "derived-figures": ["box-numbers", "calc", "Our calculations"],
};

const PARTY = { D: "Democrat", R: "Republican", I: "Independent" };
const pages = [];

for (const f of topicFiles) {
  const e = entities[`topic:${f.slice(0, -3)}`];
  const p = new Page(`topic:${f.slice(0, -3)}`, e.url, e.title);
  p.summaryHtml = e.summary && p.render(e.summary, `topics/${f}`); // before the body: the summary comes first on the page
  p.body = p.render(numberTiles(e.text), `topics/${f}`);
  Object.assign(p, { summary: e.summary, line: e.summary, seo: e.seo, description: e.description });
  p.sourceFile = `analysis/topics/${f}`;
  pages.push(p);
}

for (const person of people) {
  const id = `person:${person.id}`;
  const e = entities[id];
  const p = new Page(id, e.url, e.title);
  const file = `analysis/people/${person.id}.md`;
  const has = fs.existsSync(path.join(ROOT, file));
  // A profile's front matter holds its <title> and description; a person without one gets both from people.csv below
  const { data: fm, content } = has ? matter(read(file)) : { data: {}, content: `# ${e.title}\n` };
  const text = content.replace(/^Official page: .*\n/m, "");
  const [h1, ...rest] = text.split("\n");
  const pos = positions.filter((r) => r.actor === person.id);
  const opts = options.filter((r) => r.proposed_by.split(/[;,]\s*/).includes(person.id));
  const decisionLink = (d) => `<a href="/decisions/#${d}">${esc(decisions[d]?.decision || d)}</a>`;
  let gen = "";
  if (pos.length)
    gen +=
      `\n\n## Positions on decisions\n\n${STACK}\n` +
      table(
        ["Decision", "Date", "Position", "Venue", "Source"],
        pos.map((r) => [decisionLink(r.decision), esc(r.date), esc(r.stance), r.venue, r.source]),
      );
  if (opts.length)
    gen +=
      `\n\n## Options proposed\n\n${STACK}\n` +
      table(
        ["Decision", "Date", "Option", "Source"],
        opts.map((r) => [decisionLink(r.decision), esc(r.proposed_on), esc(r.option), r.source]),
      );
  p.body = p.render(
    [h1, "", "<!--summary-->", ...rest].join("\n") +
      (has
        ? ""
        : `\n\n<p class="box no-profile">The archive has no profile of this person yet. Here's their role and the pages that mention them.</p>`) +
      gen,
    `people/${person.id}.md`,
  );
  // People get a factual card from people.csv, never a prose summary
  const r = person;
  const office = [r.office + (r.district ? `, District ${r.district}` : ""), PARTY[r.party] || r.party]
    .filter(Boolean)
    .join(" · ");
  const cites = p.render(r.source, "people/people.csv").replace(/^<p>|<\/p>\n?$/g, "");
  p.personCard =
    `<section class="box person-card" aria-label="Office and role"><p class="pc-office">${esc(office)}</p>${r.area ? `<p>${esc(r.area)}</p>` : ""}` +
    (r.role_2027 ? `<p><span class="year">2027</span><span class="vh">: </span> ${esc(r.role_2027)}</p>` : "") +
    `<p class="pc-more">${[r.role_2025_26 && `2025-26: ${esc(r.role_2025_26)}`, r.official_page && `<a href="${esc(r.official_page)}">Official page</a>`].filter(Boolean).join(" · ")}</p>` +
    `<p class="pc-src">Sources: ${cites}</p></section>`;
  p.line = [office, r.area].filter(Boolean).join(" · ");
  Object.assign(p, {
    seo: fm.title?.trim(),
    description:
      fm.description?.trim() ||
      clip(
        (
          `${e.title} (${[PARTY[r.party], r.district && `${r.office.split(" ")[0]} District ${r.district}`, r.area].filter(Boolean).join(", ") || r.office}): ` +
          `${r.role_2025_26 || r.role_2027}. Their part in Oregon's school budget, cited.`
        )
          .replace(/\bN\/NE\b/g, "North and Northeast")
          .replace(/\bS\/SW\b/g, "South and Southwest"),
        160,
      ),
  });
  p.sourceFile = has ? file : "analysis/people/people.csv";
  p.stub = !has;
  pages.push(p);
}

const who = new Page("who", "/who-decides/", "Who decides");
who.body =
  who.render(
    `# Who decides

The Governor proposes a budget; the Legislature's Ways and Means committee writes the final one. These are the
people with a role in a decision this archive tracks.`,
    "who-decides.md",
  ) +
  table(
    ["Name", "Office", "Area", "Role 2025-26", "Role 2027"],
    people.map((r) => [
      `<a href="/people/${r.id}/" data-card="person:${r.id}">${esc(r.name)}</a>`,
      esc([r.office, r.district && `District ${r.district}`, r.party && `(${r.party})`].filter(Boolean).join(" ")),
      esc(r.area),
      esc(r.role_2025_26),
      esc(r.role_2027),
    ]),
  );
people.forEach((r) => {
  who.refs.add(`person:${r.id}`);
  who.card(`person:${r.id}`, entities[`person:${r.id}`]);
});
who.sourceFile = "analysis/people/people.csv";
Object.assign(who, {
  seo: "Who decides Oregon's K-12 budget",
  description:
    "Gov. Kotek and the Oregon legislators who write the school budget: Ways and Means co-chairs and the Education Subcommittee, with their roles.",
});
pages.push(who);

// Glossary: one page per row of glossary.csv (search returns terms), and a list of them all
const slugs = new Set();
for (const g of glossaryAll) {
  const slug = termSlug(g.term);
  if (slugs.has(slug)) throw new Error(`glossary.csv: two terms make the page /glossary/${slug}/`);
  slugs.add(slug);
  const p = new Page(`glossary:${slug}`, `/glossary/${slug}/`, termTitle(g));
  p.term = g;
  p.body = p.render(`# ${termTitle(g)}\n\n${g.definition} ${g.source}`, "glossary.csv");
  p.line = g.tooltip || clip(plain(g.definition), 160);
  p.description = clip(plain(g.definition).replace(/\s+/g, " ").trim(), 160);
  p.sourceFile = "analysis/glossary.csv";
  pages.push(p);
}
const glossaryPage = new Page("glossary", "/glossary/", "Glossary");
{
  // One box per first letter (digits under #), with an A-Z bar; a letter with no terms shows greyed, not linked
  const byLetter = Object.groupBy(
    [...glossaryAll].sort((a, b) => a.term.localeCompare(b.term, "en", { sensitivity: "base" })),
    (g) => (/[A-Z]/i.test(g.term[0]) ? g.term[0].toUpperCase() : "#"),
  );
  // The line under a term (#414): its tooltip without the "ADM: average daily membership," the title already shows,
  // else the start of its definition
  const re = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const listLine = (g) => {
    const lead = new RegExp(`^(${re(g.term)}:\\s*)?(${re(g.full_name || g.term)}(\\s*[:,]\\s*|$))?`, "i");
    const cut = (x) => (termTitle(g) !== g.term ? x.replace(lead, "") : x);
    const t = cut(g.tooltip) || cut(clip(plain(g.definition), 160));
    return t[0].toUpperCase() + t.slice(1);
  };
  const letters = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
  const id = (l) => (l === "#" ? "letter-num" : `letter-${l.toLowerCase()}`);
  glossaryPage.body =
    `<p>${glossaryAll.length} terms and abbreviations. Pick a letter to jump to it.</p>` +
    `<nav class="az" aria-label="Glossary by letter"><ul>${letters
      .map((l) =>
        byLetter[l]
          ? `<li><a href="#${id(l)}">${l === "#" ? '#<span class="vh"> Numbers</span>' : l}</a></li>`
          : `<li aria-hidden="true"><span>${l}</span></li>`,
      )
      .join("")}</ul></nav>` +
    letters
      .filter((l) => byLetter[l])
      .map(
        (l) =>
          `<section class="box letter" aria-labelledby="${id(l)}"><h2 id="${id(l)}">${l === "#" ? '<span aria-hidden="true">#</span><span class="vh">Numbers</span>' : l}</h2><ul class="glossary-list">${byLetter[
            l
          ]
            .map(
              (g) =>
                `<li><a href="/glossary/${termSlug(g.term)}/">${esc(termTitle(g))}</a><p>${esc(listLine(g))}</p></li>`,
            )
            .join("")}</ul><p class="to-top"><a href="#content">Back to top</a></p></section>`,
      )
      .join("");
}
glossaryPage.sourceFile = "analysis/glossary.csv";
Object.assign(glossaryPage, {
  seo: "Glossary of Oregon school funding terms",
  description:
    "Plain-language definitions of the abbreviations and budget terms used on this site: SSF, CSL, QEM, JPEA, ESF, biennium, kicker and more, each cited.",
});
pages.push(glossaryPage);

// Visuals: one page each, with the visual, its text version, its sources and (in the side column) the pages that use it
for (const v of Object.values(visuals)) {
  const p = new Page(`visual:${v.id}`, `/visuals/${v.id}/`, v.title);
  // One line per document, with a chip for each page cited
  const docs = new Map();
  for (const t of visualTags(v)) {
    const [, k, b] = t.match(/^\[(\w+):(.+)\]$/);
    const key = k === "SRC" ? `SRC:${b.split(/\s+p\./)[0]}` : `${k}:${b}`;
    if (!docs.has(key)) docs.set(key, [citeCard(k, b).title, []]);
    docs.get(key)[1].push(t);
  }
  const sources = [...docs.values()].map(([title, tags]) => `- ${title} ${tags.join(" ")}`);
  p.body = p.render(
    `# ${v.title}\n\n<!-- site: visual ${v.id} -->\n\n## Sources\n\n${sources.join("\n")}\n`,
    `visuals/${v.id}.json`,
  );
  Object.assign(p, { description: v.description, sourceFile: `analysis/visuals/${v.id}.json`, boxes: true });
  pages.push(p);
}
// The list is filled once backlinks are known: each visual under the first page that shows it (see below)
const visualsPage = new Page("visuals", "/visuals/", "Charts and diagrams");
{
  Object.assign(visualsPage, {
    sourceFile: "analysis/visuals",
    seo: "Charts and diagrams of Oregon school funding",
    description: "Every chart and diagram on this site, each with a text version and the documents it's drawn from.",
  });
  pages.push(visualsPage);
}

// Tools: the formula calculator (adr/20261209-1246-tools-pages-for-calculators.md) and the /tools/ list
{
  const DATA = "analysis/data/ssf_districts_2026-27.csv";
  const STATE = "analysis/data/ssf_statewide_2026-27.csv";
  const state = Object.fromEntries(csv(STATE).map((r) => [r.id, Number(r.value)]));
  const n = (r, k) => Number(r[k]);
  const counts = (r, y) => ({
    sped: n(r, `sped_${y}`) + n(r, `sped_above_cap_${y}`),
    el: n(r, `el_${y}`),
    poverty: n(r, `poverty_${y}`) + n(r, `foster_nd_${y}`), // ORS 327.013 weighs both at 0.25 together
    pregnant_parenting: n(r, `pregnant_parenting_${y}`),
    small: n(r, `remote_elem_${y}`) + n(r, `small_hs_${y}`), // the small school corrections, in ADMw
  });
  const IDS = "analysis/data/district_ids.csv";
  const locale = Object.fromEntries(csv(IDS).map((r) => [r.id, Number(r.nces_locale)]));
  const model = {
    pot: state.district_pot,
    ratio: state.funding_ratio,
    weights: {
      sped: state.weight_sped,
      el: state.weight_el,
      poverty: state.weight_poverty,
      pregnant_parenting: state.weight_pregnant_parenting,
      small: 1,
    },
    districts: csv(DATA).map((r) => ({
      id: r.id,
      name: r.district,
      county: r.county,
      ext: n(r, "extended_admw"),
      cur: n(r, "admw_2026_27"),
      prior: n(r, "admw_2025_26"),
      target: n(r, "target_per_admw"),
      trans: n(r, "transportation_grant"),
      local: n(r, "local_revenue"),
      adj: n(r, "revenue_adjustment"),
      ssf: n(r, "ssf_grant"),
      counts: { cur: counts(r, "2026_27"), prior: counts(r, "2025_26") },
      admr: n(r, "admr_2026_27"),
      locale: locale[r.id],
    })),
  };
  const base = checkFormula(model); // fails the build if the formula stops matching ODE's printed grants
  const bal = balance(summarize(base));
  const usd = (v) => `$${Math.round(v).toLocaleString("en-US")}`;
  const trans = model.districts.reduce((s, d) => s + d.trans, 0);
  const E = "[SRC:ode/ssf/2026-27_ssf-estimates_2026-11-16.pdf p.1]";
  const B = "[SRC:ode/ssf/2026-27_admw-breakout_2026-11-16.pdf p.1]";
  const ORS = "[SRC:legislature/ors/ors327.html]";
  const EXAMPLE = "1925"; // Molalla River SD 35, the district formula-worked-example uses
  const FIELDS = [
    ["sped", "Special education", "each student in special education"],
    ["el", "English learners", "each student in an English learner program"],
    [
      "poverty",
      "Poverty",
      "each student in poverty, in foster care or in a facility for neglected and delinquent children",
    ],
    ["pregnant_parenting", "Pregnant and parenting", "each student in a pregnant and parenting program"],
  ];
  const p = new Page("tool:formula-calculator", "/tools/formula-calculator/", "State School Fund formula calculator");
  const smallAdmw = model.districts.reduce((t, d) => t + d.counts.cur.small, 0);
  const smallField = `<div class="calc-field"><label for="w-small">Small school corrections</label><input id="w-small" name="small" type="number" min="0.5" max="2" step="0.1" value="1" inputmode="decimal" aria-describedby="w-small-hint w-small-error"><p id="w-small-hint" class="calc-hint">Scales the set amounts the law adds for remote small elementary schools and small high schools, from 0.5 to 2. Current law: 1.00, at which they add ${Math.round(smallAdmw).toLocaleString("en-US")} weighted students to the 2026-27 count.</p><p id="w-small-diff" class="calc-delta"></p><p id="w-small-error" class="calc-error" aria-live="polite"></p></div>`;
  const form =
    FIELDS.map(
      ([k, label, who]) =>
        `<div class="calc-field"><label for="w-${k}">${label}</label><input id="w-${k}" name="${k}" type="number" min="0" max="3" step="0.05" value="${model.weights[k]}" inputmode="decimal" aria-describedby="w-${k}-hint w-${k}-error"><p id="w-${k}-hint" class="calc-hint">Extra weight for ${who}. Current law: ${model.weights[k].toFixed(2)}. Applies to ${Math.round(model.districts.reduce((t, d) => t + d.counts.cur[k], 0)).toLocaleString("en-US")} students in the 2026-27 count.</p><p id="w-${k}-diff" class="calc-delta"></p><p id="w-${k}-error" class="calc-error" aria-live="polite"></p></div>`,
    ).join("") + smallField;
  const rows = [...base.rows]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(rowHtml)
    .join("");
  const bySize = model.districts.map((d) => sizeOf(d.admr));
  const byLocale = model.districts.map((d) => localeOf(d.locale));
  const unplaced = model.districts.filter((d, i) => !byLocale[i] || !bySize[i]).map((d) => d.name);
  if (unplaced.length) throw new Error(`formula calculator: no size or locale for ${unplaced.join(", ")}`);
  const groupTable = (id, caption, first, names, of) =>
    `<h3 id="${id}-h">${caption}</h3><section class="scroll" tabindex="0" aria-labelledby="${id}-h"><table class="calc-groups" aria-labelledby="${id}-h"><thead><tr><th scope="col">${first}</th><th scope="col">Districts</th><th scope="col">Get more</th><th scope="col">Get less</th><th scope="col">Total change</th><th scope="col">Median per ADMw</th></tr></thead><tbody id="${id}">${groupHtml(groups(base.rows, of, names))}</tbody></table></section>`;
  const sort = (key, label) => `<button type="button" class="calc-sort" data-sort="${key}">${label}</button>`;
  p.body =
    p.render(
      `This calculator changes the extra weight the State School Fund formula gives some students and shows how each school district's 2026-27 grant would change, with the total the state shares out held where it is ${ORS}. It starts from the Oregon Department of Education's Nov. 16, 2026, estimate of every district's grant ${E} ${B}.

The results are our own illustrative calculation, not department figures. Student counts stay as the department counted them; only the weights change.`,
      "tools/formula-calculator",
    ) +
    `<h2>Weights to try</h2><div id="calc-form" class="calc-form">${form}<p class="calc-actions"><button type="button" id="calc-reset" class="btn btn-2">Back to current law</button></p></div>` +
    `<details class="calc-why"><summary>Why only these weights?</summary>${p.render(
      `These four are the only per-student weights the department prints with a student count for every district ${B}. Special education here includes students the department approved above the 11% limit, and poverty includes students in foster care or in facilities for neglected and delinquent children, which the law weights together ${ORS}.

- **Union high school (0.2) and elementary-only (minus 0.1):** in the law ${ORS}, but the department's breakout prints no line or count for them ${B}.
- **Remote small elementary and small high school corrections:** not a weight per student. The law adds a set amount for each small school ${ORS}, and the department prints only that amount ${B}. Raising a weight makes those amounts a smaller share of the total, so the calculator has a separate box that scales them.
- **Post-graduate scholars (minus 0.25):** printed, but no district has any in 2026-27 ${B}, so changing it changes nothing.
- **The 11% special education limit and the 2.0 limit on a student's combined extra weight** ${ORS}: limits, not weights, and not modelled here.`,
      "tools/formula-calculator",
    )}</details>` +
    `<h2>What changes</h2><dl id="calc-summary" class="calc-summary">` +
    `<div><dt>${icon("up", "i calc-i-up")}Increased funding</dt><dd><span id="calc-gain">$0</span><span class="calc-hint"><span id="calc-up">No district gets more</span>.</span></dd></div>` +
    `<div><dt>${icon("down", "i calc-i-down")}Reduced funding</dt><dd><span id="calc-hold">$0</span><span class="calc-hint"><span id="calc-down">No district gets less</span>.</span></dd></div>` +
    `<div><dt>${icon("diff", "i calc-i")}Difference</dt><dd><span id="calc-diff">${signed(bal.value)}</span><span class="calc-hint">Increased minus reduced.</span></dd></div>` +
    `<div><dt>${icon("divide", "i calc-i")}Per weighted student</dt><dd><span id="calc-ratio">${usd(base.ratio * 4500)}</span><span id="calc-ratio-diff" class="calc-delta">Same as current law</span><span class="calc-hint">$4,500 times the funding ratio, <span id="calc-ratio-n">${base.ratio.toFixed(9)}</span>.</span></dd></div></dl><p id="calc-say" class="vh" aria-live="polite"></p>` +
    `<div class="calc-notes"><div class="calc-where"><p><strong>Where the difference goes.</strong> Two groups share the total without showing a change in the table: students outside the district pages, who aren't in it, and districts with a $0 grant, whose local taxes cover a change in their formula amount until it passes them. What they lose, other districts gain, and the other way round.</p><div id="calc-balance">${balanceHtml(bal.items)}</div></div>` +
    `<p><strong>Reduced funding</strong> is also a cost: if the state spent this much more, on top of the formula, no district would get less than the department's estimate.</p>` +
    `<p><strong>Per weighted student</strong> spreads the money over every weighted student (<a href="#the-math">see The math</a>). Each district's amount also moves $25 for each year its teachers' average experience is above or below the state's. The department's: ${usd(model.ratio * 4500)} (${model.ratio.toFixed(9)}).</p>` +
    `<p>Weights don't change the formula's total, ${usd(model.pot)} (<a href="#the-math">see The math</a>), so money added to some districts comes out of others. Counts include changes of $1 or more.</p></div>` +
    `<h2>Who gains and loses</h2>` +
    p.render(
      `Each district's change, added up by kind of district: by size, in resident students (ADMr) in 2026-27 ${B}, and by the locale type the National Center for Education Statistics gives each district [SRC:reference/nces/2024-25_edge-geocode-public-lea.zip]. Median per ADMw is the middle district's change per weighted student (with an even number of districts, the average of the middle two). Counts include changes of $1 or more.`,
      "tools/formula-calculator",
    ) +
    groupTable("calc-by-size", "By size", "Resident students", SIZE_NAMES, bySize) +
    groupTable("calc-by-locale", "By locale", "Locale", LOCALE_NAMES, byLocale) +
    p
      .render(
        `A district's locale comes from the locales of its schools, weighted by enrollment, not from its land area, so a large district can cover several types [SRC:reference/nces/edge-geocode-public-techdoc.pdf p.10].`,
        "tools/formula-calculator",
      )
      .replace("<p>", '<p class="calc-hint">') +
    `<h2>District by district</h2>` +
    p
      .render(
        "2026-27 estimate is the department's Nov. 16, 2026, estimate of each district's grant for the 2026-27 school year. Your weights is the grant with the weights above. A district with more local revenue, mostly property taxes, gets less from the state for the same students, so switch to state plus local to compare what districts have in all. Per ADMw divides the change by the district's ADMw, its weighted enrollment, as the 2026-27 estimate counts it: the larger of this year's and last year's.",
        "tools/formula-calculator",
      )
      .replace("<p>", '<p class="calc-hint">') +
    `<fieldset id="calc-view" class="calc-view"><legend>Show</legend><label><input type="radio" name="calc-view" value="grant" checked> State grant</label><label><input type="radio" name="calc-view" value="formula"> State plus local revenue</label></fieldset>` +
    `<p class="calc-filter"><label for="calc-filter">Filter by district or county</label><input id="calc-filter" type="search" autocomplete="off" aria-describedby="calc-shown"><span id="calc-shown" class="calc-hint" aria-live="polite"></span></p>` +
    `<section class="scroll" tabindex="0" aria-label="District table"><table class="calc-table"><thead><tr><th scope="col" aria-sort="ascending">${sort("name", "District")}</th><th scope="col">${sort("county", "County")}</th><th scope="col">${sort("ode", "2026-27 estimate")}</th><th scope="col">${sort("grant", "Your weights")}</th><th scope="col">${sort("change", "Change")}</th><th scope="col">${sort("perWeighted", "Per ADMw")}</th></tr></thead><tbody id="calc-rows">${rows}</tbody></table></section>` +
    p
      .render(
        `\\* **$0 grant.** The department's estimate counts at least as much local revenue, mostly property taxes, as each of these ${base.rows.filter((r) => r.ode <= 0).length} districts' formula amount, so the state pays them nothing ${E}. It prints their local revenue equal to the formula amount, with a negative Revenue Adjustment for the rest; only these districts have one ${E}. By our reading, that adjustment is the amount above the formula, so the calculation adds it back: one of these districts gets a grant here only once its formula amount passes its full local revenue.`,
        "tools/formula-calculator",
      )
      .replace("<p>", '<p id="calc-zero" class="calc-hint calc-note">') +
    `<h2>The math</h2>` +
    p.render(
      `The formula shares a fixed amount. Transportation grants come off the top, and one multiplier, the funding ratio, spreads the rest over every weighted student in the state ${ORS} ${E}.`,
      "tools/formula-calculator",
    ) +
    `<table><thead><tr><th scope="col">Step</th><th scope="col">Amount</th></tr></thead><tbody class="calc-math">` +
    `<tr><th scope="row">Money for district formula revenue, 2026-27 (state and local)</th><td>${usd(model.pot)}</td></tr>` +
    `<tr><th scope="row">Less transportation grants</th><td>−${usd(trans)}</td></tr>` +
    `<tr><th scope="row">Left for General Purpose Grants</th><td>${usd(model.pot - trans)}</td></tr>` +
    `<tr><th scope="row">Divided by every weighted student at $4,500, adjusted for teacher experience (including students the department funds outside the district pages)</th><td id="calc-base">${usd((model.pot - trans) / base.ratio)}</td></tr>` +
    `<tr class="calc-total"><th scope="row">Funding ratio</th><td id="calc-ratio-2">${base.ratio.toFixed(9)}</td></tr></tbody></table>` +
    p.render(
      `Then, for each district, the General Purpose Grant is its weighted students times $4,500 plus $25 for each year its teachers' average experience is above the state's (less for each year below), times the funding ratio. Its grant is that plus its transportation grant, minus its local revenue, and never less than $0 ${ORS} [SRC:ode/ssf/2026-27_ssf-estimates_2026-11-16.pdf p.13]. Raising a weight adds weighted students, so the divisor grows and the ratio falls for every district. [[visual:formula-worked-example]] explains each step with one district's student counts.

### One district, step by step

The tables below show one district's students with extra weight, then work it through at current law and at the weights above, side by side, and change with them. Pick a district here or by its name in the table above. A hand calculation from these numbers can differ by a dollar, because each amount is rounded.`,
      "tools/formula-calculator",
    ) +
    `<p class="calc-filter"><label for="calc-ex">District</label><select id="calc-ex">${[...model.districts]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((d) => `<option value="${d.id}"${d.id === EXAMPLE ? " selected" : ""}>${d.name}</option>`)
      .join("")}</select></p>` +
    `<table class="calc-students"><thead><tr><th scope="col">Students</th><th scope="col">2026-27</th><th scope="col">2025-26</th><th scope="col">Weight</th></tr></thead><tbody id="calc-ex-students">${studentsHtml(
      model.districts.find((d) => d.id === EXAMPLE),
      model.weights,
    )}</tbody></table>` +
    `<section class="scroll" tabindex="0" aria-label="Worked example"><table class="calc-ex"><thead><tr><th scope="col">Step</th><th scope="col">Current law</th><th scope="col">Your weights</th></tr></thead><tbody id="calc-ex-rows" class="calc-math">${exampleHtml(
      workedExample(
        model.districts.find((d) => d.id === EXAMPLE),
        base.rows.find((x) => x.id === EXAMPLE),
        base.ratio,
        base.rows.find((x) => x.id === EXAMPLE),
        base.ratio,
      ),
    )}</tbody></table></section>` +
    p.render(
      `## How it works

- **Weights.** The formula counts each student once, then adds extra weight for students who cost more to teach: 1.0 for special education, 0.5 for English learners and 0.25 for students in poverty, in foster care or in facilities for neglected and delinquent children ${ORS}. The department also adds 1.0 for students in pregnant and parenting programs [SRC:ode/ssf/2013-11-15_sftf-definition-of-weights.pdf p.11] ${B}.
- **Small school corrections.** The law adds a set number of weighted students for each remote small elementary school and small high school ${ORS}, and the department prints each district's amount for both years ${B}. The scale multiplies both, so 1 is current law.
- **Each district's weighted students.** For each district, the calculation adds the number of students times the change in weight to both years' weighted enrollment as the department printed them, then takes the larger year, as the formula does ${ORS} ${B}. Charter schools the department lists with a district count with it ${B}.
- **A fixed total.** The money the department shares among districts, ${usd(model.pot)}, stays the same ${E}. So when weights rise, the funding ratio falls until grants again use up that money ${ORS}. The weighted students the department funds outside the district pages stay at the department's count and get the new ratio too.
- **The grant.** A district's grant is its General Purpose Grant plus its transportation grant, minus its local revenue, and never less than zero ${ORS} [SRC:ode/ssf/2026-27_ssf-estimates_2026-11-16.pdf p.13]. For the districts the department gives $0, the calculation uses local revenue before the department's cap (see the note under the table).
- **Check.** With current law's weights, the calculation gives back every district's printed grant to within $1; the site's build fails if it doesn't.
- **Left out.** The weights and limits under "Why only these weights?" above. Grants to education service districts and high-cost disability grants ${E}. Any change in enrollment. These are November estimates, not final payments ${E}.
- **Data.** Every district's figures: [\`${DATA}\`](${BLOB}${DATA}); statewide figures and weights: [\`${STATE}\`](${BLOB}${STATE}); each district's locale: [\`${IDS}\`](${BLOB}${IDS}).
`,
      "tools/formula-calculator",
    ) +
    `<script type="application/json" id="calc-data">${JSON.stringify(model).replace(/</g, "\\u003c")}</script><script type="module" src="/assets/calculator.js"></script>`;
  Object.assign(p, {
    sourceFile: [DATA, STATE, IDS, "site-11ty/src/assets/ssf-formula.js"],
    seo: "Oregon school funding formula calculator",
    description:
      "Change the State School Fund formula's student weights and see each Oregon school district's 2026-27 grant, at the same total.",
    boxes: true,
    wide: true,
    crumbs: [
      ["Home", "/"],
      ["Tools", "/tools/"],
    ],
  });
  pages.push(p);

  const t = new Page("tools", "/tools/", "Tools");
  t.body = `<ul class="topic-list box"><li><a class="list-link" href="${p.url}">${esc(p.title)}</a><p>${esc(p.description)}</p></li></ul>`;
  Object.assign(t, {
    sourceFile: "site-11ty/src/_data/archive.js",
    seo: "Tools for exploring Oregon school funding",
    description:
      "Interactive tools for exploring how Oregon school funding could change, each labelled as our own work.",
  });
  pages.push(t);
}

for (const f of guideFiles) {
  const e = entities[`guide:${f.slice(0, -3)}`];
  const p = new Page(`guide:${f.slice(0, -3)}`, e.url, e.title);
  p.summaryHtml = e.summary && p.render(e.summary, `guides/${f}`);
  p.body = p.render(e.text, `guides/${f}`);
  // "Last updated" counts the topics its steps are built from
  const files = [`analysis/guides/${f}`, ...e.topics.map((t) => `analysis/topics/${t}.md`)];
  Object.assign(p, { summary: e.summary, line: e.summary, seo: e.seo, description: e.description, sourceFile: files });
  p.boxes = true;
  pages.push(p);
}
{
  const p = new Page("guides", "/guides/", "Guides");
  p.body = `<ul class="topic-list box">${guideFiles
    .map((f) => {
      const id = p.card(`guide:${f.slice(0, -3)}`, entities[`guide:${f.slice(0, -3)}`]);
      const e = entities[id];
      return `<li><a class="list-link" href="${e.url}" data-card="${id}">${esc(e.title)}</a><p>${esc(e.description)}</p></li>`;
    })
    .join("")}</ul>`;
  Object.assign(p, {
    sourceFile: "analysis/guides",
    seo: "Guides to Oregon school funding",
    description:
      "Step-by-step walkthroughs of Oregon K-12 funding, each step linked to the topic page that holds its evidence.",
  });
  pages.push(p);
}

// Topics: the list the old placeholder home page held, now its own page
const topicsPage = new Page("topics", "/topics/", "Topics");
topicsPage.body = Object.entries(TOPIC_GROUPS)
  .map(
    ([group, lede]) =>
      `<h2>${esc(group)}</h2><p class="list-lede">${esc(lede)}</p><ul class="topic-list box">${topicOrder
        .filter((id) => entities[id].group === group)
        .map((id) => {
          const e = entities[id];
          topicsPage.card(id, e);
          return `<li><a class="list-link" href="${e.url}" data-card="${id}">${esc(e.title)}</a><p>${esc(e.lines[0])}</p></li>`;
        })
        .join("")}</ul>`,
  )
  .join("");
topicsPage.sourceFile = "analysis/topics";
Object.assign(topicsPage, {
  seo: "Oregon K-12 funding topics",
  description:
    "Cited explainers on Oregon school funding: the State School Fund formula, the Quality Education Model, the school reserve, online charters, results and more.",
});
pages.push(topicsPage);

// ------------------------------------------------------------- pages built from the decision files, data and lists

// A Markdown table; cells may hold Markdown and citation tags
const mdTable = (head, rows, stack = false) =>
  [
    ...(stack ? [STACK, ""] : []),
    `| ${head.join(" | ")} |`,
    `|${"---|".repeat(head.length)}`,
    ...rows.map(
      (r) =>
        `| ${r
          .map((c) =>
            String(c ?? "")
              .replace(/\|/g, "\\|")
              .replace(/\n/g, " "),
          )
          .join(" | ")} |`,
    ),
  ].join("\n");
// A people.csv id as a linked name; an organization's name as it is
const actor = (a) => (entities[`person:${a}`] ? `[${entities[`person:${a}`].name}](/people/${a}/)` : a);
const questions = csv("analysis/questions.csv");

// One generated page: Markdown through the same rendering as topics, sections as cards
function listPage(id, url, title, text, files, { seo, description, boxes = true, wide = false, srcFile } = {}) {
  const p = new Page(id, url, title);
  // the chart's citation tags stay raw here: render turns them into pills with the rest of the page
  p.body = p.render(text, srcFile || path.posix.relative("analysis", files[0]));
  Object.assign(p, { sourceFile: files, seo, description, boxes, wide });
  pages.push(p);
  return p;
}

// an open question's answer is what's known so far (adr/20261126-2036-partial-answers-on-open-questions.md);
// an answer may name several pages, separated by "; "
const answerLinks = (a) =>
  a
    .split(/;\s*/)
    .map((x) => `\`${x}\``)
    .join(", ");
// A closed-set label (option kind, status) as a text pill: the word is the cue, no icon or colour
const pill = (t) => `<span class="pill">${esc(t[0].toUpperCase() + t.slice(1))}</span>`;
const knownSoFar = (q) => (q.status === "open" && q.answer ? ` · what's known so far: ${answerLinks(q.answer)}` : "");

function questionRows(qs) {
  const status = (q) =>
    q.status === "answered" && q.answer
      ? `${pill("answered")} ${answerLinks(q.answer)}`
      : pill(q.status) + knownSoFar(q) + (q.issue ? ` · [follow the work](${REPO}/issues/${q.issue})` : "");
  return mdTable(
    ["Question", "Asked by", "Needed by", "Status"],
    qs.map((q) => [q.question, q.asked_by, q.needed_by || "no date", status(q)]),
  );
}

// What's being decided: decisions.md, with each "<!-- site: decision <id> -->" replaced by that decision's tables
{
  const optText = Object.fromEntries(options.map((o) => [o.id, o.option]));
  let n = 0;
  let text = read("analysis/decisions.md").replace(/<!-- site: decision ([\w-]+) -->\n/g, (_, id) => {
    const d = decisions[id];
    if (!d) throw new Error(`decisions.md: no decision ${id} in decisions.csv`);
    n++;
    const out = [`**Decided by:** ${d.decided_by} · **Due:** ${d.due} · **Status:** ${pill(d.status)} ${d.source}`];
    if (d.outcome) out.push("", `**Outcome:** ${d.outcome} ${d.outcome_source}`);
    out.push(
      "",
      "### Baseline and options",
      "",
      mdTable(
        ["", "Option", "Proposed by", "When", "Amount", "Formality", "Source"],
        options
          .filter((o) => o.decision === id)
          .map((o) => [
            pill(o.kind),
            o.option,
            o.proposed_by ? o.proposed_by.split(/;\s*/).map(actor).join(", ") : "—",
            o.proposed_on || "—",
            o.amount || "—",
            o.formality,
            o.source,
          ]),
        true,
      ),
    );
    const ps = positions.filter((r) => r.decision === id).sort((a, b) => a.date.localeCompare(b.date));
    if (ps.length)
      out.push(
        "",
        "### Who stands where",
        "",
        mdTable(
          ["Who", "When", "On", "Stance", "Venue", "Source"],
          ps.map((r) => [
            actor(r.actor),
            r.date,
            optText[r.option] || "the decision as a whole",
            r.stance,
            r.venue,
            r.source,
          ]),
          true,
        ),
      );
    const qs = questions.filter((q) => q.decision === id);
    if (qs.length) out.push("", "### Questions", "", questionRows(qs));
    return `${out.join("\n")}\n`;
  });
  if (n !== Object.keys(decisions).length)
    throw new Error(`decisions.md has ${n} decision markers; decisions.csv has ${Object.keys(decisions).length} rows`);
  const standing = questions.filter((q) => !q.decision);
  text = text.replace(
    "<!-- site: standing questions -->\n",
    `${standing.length ? questionRows(standing) : "None yet."}\n`,
  );
  listPage(
    "decisions",
    "/decisions/",
    "What's being decided",
    text,
    [
      "analysis/decisions.md",
      "analysis/decisions.csv",
      "analysis/options.csv",
      "analysis/positions.csv",
      "analysis/questions.csv",
    ],
    {
      seo: "What's being decided on Oregon K-12 funding, 2027-29",
      wide: true,
      description:
        "The Governor's budget, the State School Fund amount, the Education Stability Fund and the cost model: options, who stands where, open questions, each cited.",
    },
  );
}

// Questions: answered first, then open by the date the answer is needed
{
  const about = (q) =>
    q.decision ? `[${decisions[q.decision].decision}](/decisions/#${q.decision})` : "standing research";
  const answered = questions.filter((q) => q.status === "answered");
  const open = questions
    .filter((q) => q.status === "open")
    .sort((a, b) => (a.needed_by || "9999").localeCompare(b.needed_by || "9999"));
  listPage(
    "questions",
    "/questions/",
    "Questions",
    [
      "What readers have asked, what's still being researched, and what this archive can answer so far. Each question belongs to a [decision](/decisions/) or to " +
        "standing research. Have a question? Email [hello@oregonedtrail.org](mailto:hello@oregonedtrail.org). Askers are described, never named.",
      "",
      "## Answered",
      "",
      ...(answered.length
        ? answered.map((q) => `- **${q.question}** ${about(q)} · ${answerLinks(q.answer)}`)
        : ["None yet."]),
      "",
      "## Open",
      "",
      ...open.map(
        (q) =>
          `- **${q.question}**  \n  ${about(q)} · asked by ${q.asked_by} · needed by ${q.needed_by || "no date"}` +
          knownSoFar(q) +
          (q.issue ? ` · [follow the work](${REPO}/issues/${q.issue})` : ""),
      ),
    ].join("\n"),
    ["analysis/questions.csv"],
    {
      seo: "Questions about Oregon K-12 funding",
      description:
        "What readers have asked about Oregon's 2027-29 school budget, what this archive can answer so far, and what's still open.",
    },
  );
}

// The numbers: both charts, reserves, and every figure in the data files
{
  const ssf = csv("analysis/data/ssf_history.csv");
  const nice = (s) => s.replace(/_/g, " ");
  const text = `The state's own Quality Education Commission prices what Oregon schools need. These charts use its 2026 report.

<!-- site: visual funding-2027-29 -->

<!-- site: visual ssf-history -->

## Reserves

${csv("analysis/data/reserves.csv")
  .map(
    (r) => `### ${r.fund}: about $${r.amount_billion.replace(/^~/, "")} billion (as of ${r.as_of})

**To use it:** ${r.conditions_to_use}. ${r.note} ${r.source}`,
  )
  .join("\n\n")}

More: \`topics/reserves.md\`.

## All figures

### Quality Education Model estimates

${mdTable(
  ["Budget", "Report", "Measure", "$ billion", "Note", "Source"],
  csv("analysis/data/qem_gap.csv").map((r) => [
    r.biennium,
    r.report,
    nice(r.measure),
    r.amount_billion,
    r.note,
    r.source,
  ]),
)}

### State School Fund history

${mdTable(
  ["Budget", "Stage", "$ billion", "Note", "Source"],
  ssf.map((r) => [r.biennium, nice(r.stage), r.amount_billion || "—", r.note, r.source]),
)}
`;
  listPage(
    "numbers",
    "/numbers/",
    "The numbers",
    text,
    ["analysis/data/qem_gap.csv", "analysis/data/ssf_history.csv", "analysis/data/reserves.csv"],
    {
      seo: "Oregon school funding numbers, 2027-29",
      wide: true,
      srcFile: "numbers.md",
      description:
        "State School Fund history, Quality Education Model estimates and Education Stability Fund balances for Oregon's 2027-29 budget, each with its source.",
    },
  );
}

// What they've said: every quote, with a filter by person
{
  const quotes = jsonl("analysis/people/quotes_all.jsonl");
  const who = [...new Set(quotes.map((q) => q.person))];
  const p = new Page("quotes", "/quotes/", "What they've said");
  const cards = quotes.map((q) => {
    const person = people.find((r) => r.name === q.person);
    const more = person ? ` · <a href="/people/${person.id}/">More on ${esc(q.person.split(" ").at(-1))}</a>` : "";
    const cite = p.render(q.cite, "people/quotes_all.jsonl").replace(/^<p>|<\/p>\n?$/g, "");
    return (
      `<li class="box quote-card" data-person="${esc(q.person)}"><blockquote>“${esc(q.quote)}”</blockquote>` +
      `<p class="who"><strong>${esc(q.person)}</strong>, ${esc(q.role || "")} · ${esc(q.date)}</p><p class="context">${esc(q.context || "")} ${cite}${more}</p></li>`
    );
  });
  p.body =
    `<p>Exact words from the officials who set Oregon's school funding and its rules: the Governor, the legislators who write the school budget, and state education leaders. Each has its source. Pick a person to filter.</p>` +
    `<div class="filters quote-filter" role="group" aria-label="Filter quotes by person" hidden><ul><li><button type="button" data-person="" aria-pressed="true">Everyone</button></li>` +
    who
      .map((w) => `<li><button type="button" data-person="${esc(w)}" aria-pressed="false">${esc(w)}</button></li>`)
      .join("") +
    `</ul></div>` +
    `<ul class="quotes">${cards.join("")}</ul>`;
  for (const r of people)
    if (quotes.some((q) => q.person === r.name)) {
      p.refs.add(`person:${r.id}`);
      p.card(`person:${r.id}`, entities[`person:${r.id}`]);
    }
  Object.assign(p, {
    sourceFile: ["analysis/people/quotes_all.jsonl"],
    seo: "What officials have said about Oregon school funding",
    script: "quotes",
    description:
      "Verbatim, dated and cited statements on K-12 funding from Gov. Tina Kotek, the legislators who write the school budget and state education leaders.",
  });
  pages.push(p);
}

// Promises tracker
{
  const p = new Page("promises", "/promises/", "Promises tracker");
  const cell = (t) => p.render(t, "promises.csv").replace(/^<p>|<\/p>\n?$/g, "");
  p.body =
    p.render(
      `Pledges and mandates on school outcomes and funding, and whether money came with them. Ratings follow outcomes
(what was funded, enacted or voted), not intentions: not yet rated, in the works, stalled, kept, compromise or broken.`,
      "promises.csv",
    ) +
    `<ul class="promises">${csv("analysis/promises.csv")
      .map(
        (r) =>
          `<li class="box promise-card"><p class="promise">${esc(r.promise)}</p>` +
          `<p class="who"><strong>${esc(r.who)}</strong> · ${esc(r.date)} · ${esc(r.type)}</p><dl><dt>Money attached</dt><dd>${esc(r.money_attached)}</dd>` +
          `<dt>Status</dt><dd>${esc(r.status)}</dd><dt>Rating</dt><dd>${esc(r.rating + (r.rated_on ? ` (as of ${r.rated_on})` : ""))}</dd>` +
          `<dt>Source</dt><dd>${cell(r.source)}</dd></dl></li>`,
      )
      .join("")}</ul>`;
  Object.assign(p, {
    sourceFile: ["analysis/promises.csv"],
    seo: "Oregon school goals and mandates tracker",
    description:
      "Gov. Kotek's and the state's K-12 goals and mandates (instructional time, SB 141 targets and more), and whether money was attached to each.",
  });
  pages.push(p);
}

// Timeline: upcoming rows first (soonest first), then past rows (newest first), split at build time
{
  const text = read("analysis/timeline.md");
  const rows = text.match(/^\| \d{4}-.*\|$/gm);
  const block = rows.join("\n");
  if (!text.includes(block)) throw new Error("timeline.md rows must form one contiguous table");
  const today = new Date().toISOString().slice(0, 10);
  const ahead = rows.filter((r) => r.slice(2, 12) >= today); // month-only dates ("2026-08") count as past once that month starts
  const past = rows.filter((r) => !ahead.includes(r)).reverse();
  const nice = (r) =>
    r.replace(
      /^\| (\d{4}-\d{2})(?:-(\d{2}))?(?: to \d{2}-(\d{2}))? \|/,
      (_, ym, d, end) => `| ${d ? apDate(`${ym}-${d}`, end) : apMonth(ym)} |`,
    );
  const head = "| Date | Event | Source |\n|---|---|---|\n";
  const out =
    (ahead.length ? `## Coming up\n\n${head}${ahead.map(nice).join("\n")}\n\n` : "") +
    `## What's happened\n\n${head}${past.map(nice).join("\n")}`;
  listPage("timeline", "/timeline/", "Timeline", text.replace(head + block, out), ["analysis/timeline.md"], {
    seo: "Oregon K-12 funding timeline",
    wide: true,
    description:
      "Dated events in Oregon school funding: budgets, revenue forecasts, Quality Education Model reports, executive orders and the 2027-29 budget process.",
  });
}

// Sources: every archived document by publisher, then the news records
{
  const SECTION_NAMES = {
    gov: "Governor's office",
    legislature: "Oregon Legislature",
    ode: "Oregon Department of Education and Quality Education Commission",
    fiscal: "State fiscal and economic offices",
    districts: "School districts",
    orgs: "Advocacy groups and associations",
    reference: "Reference",
  };
  const order = Object.keys(SECTION_NAMES);
  const groups = {};
  for (const p of Object.keys(manifest).sort()) {
    const g = p.split("/")[0];
    groups[g] = groups[g] || [];
    groups[g].push(p);
  }
  const li = (t) => `<li>${t}</li>`;
  // Newest first within each publisher; a document with no date goes last
  const date = (p) => srcInfo[p]?.date || ""; // the queue date wins: it corrects the manifest's
  const newest = (a, b) => date(b).localeCompare(date(a)) || a.localeCompare(b);
  const when = (d) => (d.length === 10 ? apDate(d) : d.length === 7 ? apMonth(d) : d);
  const html = [
    `<p>Every document the analysis cites, by publisher: dated ones newest first, then the rest. <strong>Original</strong> opens the publisher's copy; <strong>Archived copy</strong> is the version saved in this repository, kept in case the original changes or disappears.</p>`,
    `<p class="list-filter" hidden><label for="list-filter">Filter documents and news</label><input id="list-filter" type="search" autocomplete="off" aria-describedby="list-filter-n"><span id="list-filter-n" class="list-filter-n" aria-live="polite"></span></p>`,
  ];
  for (const top of Object.keys(groups).sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))) {
    const name = SECTION_NAMES[top] || top;
    html.push(
      `<h2>${esc(name)}</h2><ul class="source-list">${groups[top]
        .sort(newest)
        .map((p) => {
          const r = manifest[p];
          return li(
            `<strong>${esc(srcInfo[p]?.title || path.basename(p))}</strong>${date(p) ? ` · ${when(date(p))}` : ""} · <a href="${esc(r.final_url || r.url)}">Original</a> · <a href="${esc(r.stored_at || `${BLOB}sources/${p}`)}">Archived copy</a> <span class="muted">${esc(p)}</span>`,
          );
        })
        .join("")}</ul>`,
    );
  }
  html.push(
    `<h2>News coverage</h2><p>Summaries are written for this archive; follow the link to read the full story.</p><ul class="source-list">${Object.values(
      news,
    )
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .map((r) =>
        li(
          `<strong><a href="${esc(r.url)}">${esc(r.title || r.id)}</a></strong> · ${esc(r.outlet || "")}, ${when(r.date || "")}<br>${esc(r.summary || "")}`,
        ),
      )
      .join("")}</ul>`,
  );
  html.push(
    `<h2>Portland Public Schools archive</h2><p>Portland-specific material lives in the <a href="https://github.com/timaelliott/save-our-schools">PPS research archive</a>.</p>`,
  );
  const p = new Page("sources", "/sources/", "Sources");
  p.body = html.join("\n");
  Object.assign(p, {
    sourceFile: ["sources/_manifest.jsonl", "sources/news/index.jsonl"],
    boxes: true,
    seo: "Primary sources",
    script: "list-filter",
    description:
      "Every document in the Oregon K-12 funding archive: budgets, legislative hearing documents, Quality Education Model reports, forecasts and news.",
  });
  pages.push(p);
}

// What's new: updates.csv, newest first (same date: the later row first)
const updatesSorted = csv("analysis/updates.csv")
  .map((r, i) => [r, i])
  .sort((a, b) => b[0].date.localeCompare(a[0].date) || b[1] - a[1])
  .map(([r]) => r);
const updateItem = (r) =>
  `- **${apDate(r.date)}:** ${r.text}${r.page ? ` → \`${r.page}\`` : ""}${r.pr ? ` · [#${r.pr}](${REPO}/pull/${r.pr})` : ""}`;
listPage(
  "updates",
  "/updates/",
  "What's new",
  "New research, data and corrections in this archive, newest first. Each entry says what changed for readers, links to it and to the change on GitHub. Changes to how the site looks and works are listed at the end.\n\n" +
    Object.entries(
      Object.groupBy(
        updatesSorted.filter((r) => r.kind !== "site"),
        (r) => apMonth(r.date),
      ),
    )
      .map(([month, rows]) => `## ${month}\n\n${rows.map(updateItem).join("\n")}`)
      .join("\n\n") +
    "\n\n## Site changes\n\n" +
    updatesSorted
      .filter((r) => r.kind === "site")
      .map(updateItem)
      .join("\n"),
  ["analysis/updates.csv"],
  {
    boxes: false,
    seo: "What's new in the Oregon K-12 funding archive",
    description:
      "New research, data and corrections in the Oregon K-12 funding archive, newest first, each linked, with site changes listed at the end.",
  },
);

// About this site: hand-written, the only page that may say "we" (STYLE.md)
{
  const { data, content } = matter(read("website/about.md"));
  const p = listPage("about", "/about/", data.title || "About this site", content, ["website/about.md"], {
    boxes: false,
    description: data.description,
    srcFile: "about.md",
  });
  // The sample pills in the text get the same icons as real ones
  const ICON = { src: "doc", news: "news", der: "calc", pps: "archive", vid: "video" };
  p.body = p.body.replace(/<span class="cite cite-(\w+)">/g, (m, k) => `${m}${icon(ICON[k] || "doc")}`);
}

// List pages long enough to need the "On this page" box that topics and guides have
const LIST_TOC = new Set(["decisions", "sources", "questions", "timeline", "updates"]);

// Backlinks: every page that links to or first-mentions an entity
const byId = Object.fromEntries(pages.map((p) => [p.id, p]));
for (const p of pages) p.backlinks = [];
for (const p of pages) for (const id of p.refs) if (byId[id] && id !== p.id) byId[id].backlinks.push(p);
// The home page is built last, from START.md, so its visuals are found here
for (const [, id] of read("analysis/START.md").matchAll(/<!-- site: visual ([\w-]+) -->/g))
  byId[`visual:${id}`]?.backlinks.push({ id: "home", url: "/", title: "Start here" });

// Charts and diagrams, grouped under the first page that shows or links to each: topics in list order, then guides, then other pages
{
  const rank = (b) => {
    const i = topicOrder.indexOf(b.id);
    return i >= 0 ? i : b.id.startsWith("guide:") ? 100 : 200;
  };
  const groups = new Map();
  for (const v of Object.values(visuals)) {
    const home = byId[`visual:${v.id}`].backlinks
      .filter((b) => b.id !== "visuals")
      .sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title))[0];
    const key = home ? home.url : "";
    if (!groups.has(key)) groups.set(key, { home, rank: home ? rank(home) : 300, items: [] });
    visualsPage.card(`visual:${v.id}`, entities[`visual:${v.id}`]);
    groups
      .get(key)
      .items.push(
        `<li><a class="list-link" href="/visuals/${v.id}/" data-card="visual:${v.id}">${esc(v.title)}</a><p>${esc(v.description)}</p></li>`,
      );
  }
  visualsPage.body = [...groups.values()]
    .sort((a, b) => a.rank - b.rank || (a.home?.title || "").localeCompare(b.home?.title || ""))
    .map(
      (g) =>
        `<h2>${g.home ? `On <a href="${g.home.url}">${esc(g.home.title)}</a>` : "Not on a page yet"}</h2><ul class="topic-list box">${g.items.join("")}</ul>`,
    )
    .join("");
}

for (const p of pages) {
  // The layout draws the title, so the Markdown H1 goes; the person card takes the placeholder
  p.html = p.body.replace(/^\s*<h1>[\s\S]*?<\/h1>\s*/, "").replace(/(<p>)?<!--summary-->(<\/p>)?/, p.personCard || "");
  p.html = scrollTables(p.html, p.title);
  const slugs = new Set(["in-short"]);
  const heads = p.summary ? [["in-short", "In short"]] : [];
  // Heading ids as MkDocs made them (Python-Markdown's slugify), so old links to #sections keep working; {#id} sets one
  p.html = p.html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_, n, inner) => {
    const set = inner.match(/\s*\{#([\w-]+)\}\s*$/);
    if (set) inner = inner.slice(0, set.index);
    let id = set ? set[1] : slug(inner);
    for (let k = 1; slugs.has(id); k++) id = `${set ? set[1] : slug(inner)}_${k}`;
    slugs.add(id);
    // the box escapes its labels, so a heading's text is unescaped here ("Governor's", not "Governor&#39;s")
    const text = inner
      .replace(/<[^>]+>/g, "")
      .replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c))
      .replace(/&(amp|quot|lt|gt);/g, (_, e) => ({ amp: "&", quot: '"', lt: "<", gt: ">" })[e]);
    if (n === "2") heads.push([id, SECTIONS[id]?.[2] || text]);
    return `<h${n} id="${id}">${inner}</h${n}>`;
  });
  if (p.id.startsWith("topic:")) {
    // The paragraph before the first section is a note for maintainers (decision, open issues, data files): it goes to the foot
    const i = p.html.indexOf("<h2 ");
    p.note = p.html
      .slice(0, i)
      .trim()
      .replace(/(^|[\s(])#(\d+)\b/g, `$1<a href="${REPO}/issues/$2">#$2</a>`);
    p.html = p.html.slice(i);
    // Each h2 and what follows it becomes one card
    p.html = p.html.replace(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>([\s\S]*?)(?=<h2 id=|$)/g, (_, id, inner, rest) => {
      const [cls, ic, label, note] = SECTIONS[id] || ["box-plain", "", inner];
      const sub =
        note ||
        (id === "derived-figures" && rest.includes("cite-der")
          ? "Our own calculations. Each one links to its method."
          : "");
      return `<section class="box ${cls}" aria-labelledby="${id}"><h2 id="${id}">${ic ? icon(ic, "i h-icon") : ""}${label}</h2>${sub ? `<p class="box-note">${sub}</p>` : ""}${rest}</section>`;
    });
    if (p.summary)
      p.html =
        `<section class="box box-short" aria-labelledby="in-short"><h2 id="in-short">In short</h2>${p.summaryHtml}</section>` +
        p.html;
  }
  p.aside = "";
  const walk = p.id.startsWith("guide:");
  if ((p.id.startsWith("topic:") || walk || LIST_TOC.has(p.id)) && heads.length > 1)
    p.aside += `<nav class="box side-box side-top" aria-labelledby="otp"><h2 class="side-title" id="otp">On this page</h2><ul class="side-list">${heads.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`).join("")}</ul></nav>`;
  if (p.backlinks.length)
    p.aside += `<section class="box side-box" aria-labelledby="rel"><h2 class="side-title" id="rel">Related pages</h2><ul class="side-list">${p.backlinks
      .sort((a, b) => a.title.localeCompare(b.title))
      .map(
        (b) =>
          `<li><a class="with-i" href="${b.url}" data-card="${b.id}">${icon(pageIcon(b.id))}<span>${esc(b.title)}</span></a></li>`,
      )
      .join("")}</ul></section>`;
  if (p.terms.size) {
    // after Related pages; past 10, the rest behind "See N more"
    const li = [...p.terms]
      .sort((a, b) => a.term.localeCompare(b.term, "en", { sensitivity: "base" }))
      .map((g) => {
        const id = p.card(`glossary:${termSlug(g.term)}`, termCard(g));
        return `<li><a href="/glossary/${termSlug(g.term)}/" data-card="${id}">${esc(termTitle(g))}</a></li>`;
      });
    p.aside +=
      `<section class="box side-box" aria-labelledby="gls"><h2 class="side-title" id="gls">Terms on this page</h2><ul class="side-list">${li.slice(0, 10).join("")}</ul>` +
      (li.length > 10
        ? `<details class="read-more"><summary>See ${li.length - 10} more</summary><ul class="side-list">${li.slice(10).join("")}</ul></details>`
        : "") +
      `</section>`;
  }
  for (const b of p.backlinks)
    p.card(
      b.id,
      entities[b.id] ||
        (b.term && termCard(b.term)) || { kind: "Page", icon: pageIcon(b.id), title: b.title, url: b.url, lines: [] },
    );
  if (p.boxes)
    // each section of a generated page is a white card; the text before the first one stays as the intro
    p.html = p.html.replace(
      /<h2 id="([^"]+)">[\s\S]*?(?=<h2 id=|$)/g,
      (sec, id) => `<section class="box" aria-labelledby="${id}">${sec}</section>`,
    );
  if (walk && p.summary)
    p.html = `<section class="box box-short" aria-labelledby="in-short"><h2 id="in-short">In short</h2>${p.summaryHtml}</section>${p.html}`;
  p.meta = (p.note || "") + pageMeta([p.sourceFile].flat());
  p.back = p.id.startsWith("person:")
    ? ["Who decides", "/who-decides/"]
    : p.id.startsWith("glossary:")
      ? ["Glossary", "/glossary/"]
      : p.id.startsWith("visual:")
        ? ["Charts and diagrams", "/visuals/"]
        : walk
          ? ["Guides", "/guides/"]
          : null;
  p.kind =
    { topic: "Topic", guide: "Guide", person: "Person", glossary: p.id.includes(":") ? "Term" : "" }[
      p.id.split(":")[0]
    ] || "";
  // The kind named on the page's link-preview card (og-card.js); lists and one-off pages show none
  p.cardKind = p.id.startsWith("tool:") ? "Tool" : entities[p.id]?.kind || p.kind;
}

// "Last updated" and the files a page is built from, at its foot
function pageMeta(files) {
  const date = gitDate(files);
  return `<p>${date ? `Last updated ${apDate(date)} · ` : ""}Source on GitHub: ${files.map((f) => `<a href="${BLOB}${f}"><code>${f}</code></a> · <a href="${REPO}/commits/main/${f}">history</a>`).join(" · ")}</p>`;
}

// ------------------------------------------------------------- home page, from analysis/START.md

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const TAGLINE = "Following the money behind Oregon's schools.";
const START_ICONS = ["decision", "dollar", "share", "school"]; // START.md's four entry points, in order

const cap = (t) => t[0].toUpperCase() + t.slice(1);
function buildHome() {
  const p = new Page("home", "/", "");
  const inline = (t) =>
    p
      .render(t, "START.md")
      .trim()
      .replace(/^<p>([\s\S]*)<\/p>$/, "$1");
  const text = read("analysis/START.md");
  const section = (h) => (text.split(new RegExp(`^## ${h}\\s*$`, "m"))[1] || "").split(/^## /m)[0];
  const items = (block, marker) =>
    block.split("\n").reduce((out, l) => {
      if (marker.test(l)) out.push(l.replace(marker, ""));
      else if (/^\s+\S/.test(l) && out.length) out[out.length - 1] += ` ${l.trim()}`;
      return out;
    }, []);
  const [, title] = text.match(/^# (.+)$/m);
  p.title = title.trim();

  // Top band: the paragraphs between the title and the first list (the masthead already shows the tagline)
  const intro = text
    .split(/^# .+$/m)[1]
    .split(/^- /m)[0]
    .split(/\n\s*\n/)
    .map((t) => t.trim())
    .filter(Boolean)
    .filter((t) => plain(t) !== TAGLINE);
  const runBy = intro.findIndex((t) => t.startsWith("Run by "));
  const hero =
    `<section class="hero"><div class="wrap"><h1>${esc(p.title)}</h1>` +
    intro.map((t, i) => `<p class="${i === runBy ? "run-by" : "lead"}">${inline(t)}</p>`).join("") +
    `<form class="search" role="search" action="/search/" method="get"><label class="vh" for="q">Search topics, people and terms</label>` +
    `<input id="q" name="q" type="search" placeholder="Search topics, people and terms" autocomplete="off">` +
    `<button type="submit" class="search-go">${icon("search")}<span class="vh">Search</span></button></form></div></section>`;

  // Coming up: the next dated row of timeline.md, as on the live site
  const today = new Date().toISOString().slice(0, 10);
  const next = [
    ...read("analysis/timeline.md").matchAll(
      /^\| (\d{4}-\d{2}-\d{2})(?: to \d{2}-(\d{2}))? \| ([^|]+) \| ([^|]*) \|$/gm,
    ),
  ].find((m) => m[1] >= today);
  const coming = next
    ? `<section class="coming-up" aria-labelledby="coming-up">${icon("calendar", "i cu-icon")}<div class="cu-text">` +
      `<h2 id="coming-up">Coming up</h2><p class="cu-event"><strong>${apDate(next[1], next[2])}:</strong> ${inline(`${next[3].trim()} ${next[4]}`)}</p></div>` +
      `<p class="cu-more"><a href="/timeline/">All dates</a></p></section>`
    : "";

  // Start here: START.md's four entry points as cards
  const starts = text
    .split(/^- /m)
    .slice(1, 5)
    .map((b) => b.split("\n\n")[0].replace(/\n\s+/g, " ").trim())
    .map((b, i) => {
      const [, name, desc, ref] = b.match(/^\S+\s+\*\*(.+?):\*\*\s*(.+?)\s*→\s*`([^`]+)`/);
      const ent = FILE_ENTITY[ref] && entities[FILE_ENTITY[ref]];
      const url = ent ? ent.url : LINKS[ref][1];
      if (ent) p.card(FILE_ENTITY[ref], ent);
      return `<li class="start-card"><a href="${url}"${ent ? ` data-card="${FILE_ENTITY[ref]}"` : ""}>${icon(START_ICONS[i] || "topic", "i start-icon")}${esc(name)}</a><p>${inline(cap(desc))}</p></li>`;
    });

  // What's new: the latest three research or correction rows of updates.csv, newest first (same date: the later row first)
  const ups = csv("analysis/updates.csv")
    .map((r, i) => [r, i])
    .filter(([r]) => r.kind !== "site")
    .sort((a, b) =>
      (b[0].date + String(b[1]).padStart(5, "0")).localeCompare(a[0].date + String(a[1]).padStart(5, "0")),
    )
    .slice(0, 3)
    .map(([r]) => `<li class="box update"><p class="up-date">${apDate(r.date)}</p><p>${inline(r.text)}</p></li>`);

  // Read first: the first four, then the rest behind "All eight"
  const reads = items(section("Read first"), /^\d+\. /).map((t) => `<li>${inline(t)}</li>`);
  const n = reads.length;
  const readFirst =
    `<ol class="box read-first">${reads.slice(0, 4).join("")}</ol>` +
    (n > 4
      ? `<details class="read-more"><summary>All ${WORDS[n] || n}</summary><ol class="box read-first" start="5">${reads.slice(4).join("")}</ol></details>`
      : "");

  // Look things up: the Reference list
  const refs = items(section("Reference"), /^- /).map((t) => {
    const [, ref, desc] = t.match(/^`([^`]+)`:\s*(.+)$/);
    const [name, url] = LINKS[ref];
    return `<li class="look"><a href="${url}">${esc(name[0].toUpperCase() + name.slice(1))}</a><p>${inline(cap(desc))}</p></li>`;
  });

  p.html =
    coming +
    `<section class="home-sec" aria-labelledby="start-here"><h2 id="start-here">Start here</h2><ul class="start-cards">${starts.join("")}</ul></section>` +
    `<div class="home-two"><section class="home-sec" aria-labelledby="latest-updates"><h2 id="latest-updates">What's new</h2><ol class="updates">${ups.join("")}</ol><p class="sec-more"><a href="/updates/">All updates</a></p></section>` +
    `<section class="home-sec" aria-labelledby="read-first"><h2 id="read-first">Read first</h2>${readFirst}</section></div>` +
    `<section class="home-sec" aria-labelledby="reference"><h2 id="reference">Look things up</h2><ul class="look-up">${refs.join("")}</ul></section>`;
  p.html = scrollTables(p.html, p.title);
  p.hero = hero;
  p.meta = pageMeta(["analysis/START.md"]);
  return p;
}

const home = buildHome();

const nav = {
  topics: topicFiles.map((f) => entities[`topic:${f.slice(0, -3)}`]),
  people: people.map((r) => ({
    ...entities[`person:${r.id}`],
    stub: !fs.existsSync(path.join(ROOT, `analysis/people/${r.id}.md`)),
  })),
};

export default {
  pages: pages.map((p) => ({
    url: p.url,
    title: p.title,
    html: p.html,
    aside: p.aside,
    meta: p.meta,
    back: p.back,
    description: p.description || p.summary || "",
    stub: !!p.stub,
    seo: p.seo || "",
    wide: !!p.wide,
    script: p.script || "",
    crumbs: p.crumbs
      ? p.crumbs
      : p.id.startsWith("topic:")
        ? [
            ["Home", "/"],
            ["Topics", "/topics/"],
          ]
        : [["Home", "/"]],
    search: p.kind ? { kind: p.kind, line: p.line || "" } : null,
    cardKind: p.cardKind,
    cards: Object.fromEntries(
      Object.entries(p.cards).map(([k, c]) => [
        k,
        {
          kind: c.kind,
          icon: c.icon,
          title: c.title,
          url: c.url,
          external: !!c.external,
          lines: c.lines.filter(Boolean),
          also: c.also,
          pages: c.pages,
          items: c.items,
        },
      ]),
    ),
  })),
  nav: { topics: nav.topics.map(({ text, ...t }) => t), people: nav.people },
  home: {
    title: home.title,
    hero: home.hero,
    description:
      "Oregon school funding in plain words: where the money comes from, how it's shared, who decides and how to check each fact.",
    html: home.html,
    meta: home.meta,
    cards: Object.fromEntries(
      Object.entries(home.cards).map(([k, c]) => [
        k,
        {
          kind: c.kind,
          icon: c.icon,
          title: c.title,
          url: c.url,
          external: !!c.external,
          lines: c.lines.filter(Boolean),
          also: c.also,
          pages: c.pages,
          items: c.items,
        },
      ]),
    ),
  },
};
