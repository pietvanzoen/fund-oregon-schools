// pattern: functional core
// Page: the model every page is built on, its Markdown rendering and the helpers that go with it.

import path from "node:path";
import markdownIt from "markdown-it";
import { escapeHtml } from "../../assets/html.js";
import { renderIcon } from "../icons.js";
import { BLOB, REPO } from "../site.js";
import { buildCiteCard, formatCardMeta, formatShortTitle } from "./cite.js";
import { LINKS, PAGE_FILES } from "./entities.js";
import { escapeRegex, formatApDate, TAG_RE, toTermSlug } from "./format.js";
import { renderVisual } from "./visuals/index.js";

const md = markdownIt({ html: true });

// One citation chip for a run of back-to-back tags; pages of one document share an entry
function renderCiteRun(self, run) {
  const { ctx } = self;
  const { srcInfo } = ctx;
  const entries = [];
  for (const [tag] of run.matchAll(TAG_RE)) {
    const kind = tag.slice(1, tag.indexOf(":"));
    const body = tag.slice(tag.indexOf(":") + 1, -1).trim();
    const [, p, page] = kind === "SRC" ? body.match(/^(.*?)(?:\s+p\.(\d+(?:-\d+)?))?$/) : [undefined, body];
    const last = entries.at(-1);
    if (kind === "SRC" && last?.kind === "SRC" && last.p === p && page && last.pages[0]) {
      if (!last.pages.includes(page)) last.pages.push(page);
    } else if (!entries.some((e) => e.kind === kind && e.body === body)) entries.push({ kind, body, p, pages: [page] });
  }
  const cards = entries.map(({ kind, body, p, pages }) => {
    const c = buildCiteCard(ctx, kind, body);
    if (pages.length < 2) return c;
    const list = new Intl.ListFormat("en-GB").format(pages);
    return Object.assign(c, {
      chip: `${formatShortTitle(c.title)}, pp.${pages.join(", ")}`,
      label: `${formatShortTitle(c.title)}, pages ${list}`,
      lines: [
        formatCardMeta(srcInfo[p]?.url, [srcInfo[p]?.date && `Dated ${srcInfo[p].date}`, `cited at pages ${list}`]),
      ],
      pages: pages.map((page) => ({ page, url: buildCiteCard(ctx, "SRC", `${p} p.${page}`).url })),
    });
  });
  const id = `cite:${entries.map((e) => `${e.kind}:${e.p || e.body}${e.pages[0] ? ` p.${e.pages.join(",")}` : ""}`).join("|")}`;
  if (cards.length === 1) return self.chip(id, cards[0]);
  const same = cards.every((c) => c.cls === cards[0].cls);
  // Our own figures say which kind they are, so a sum and an estimate with similar titles stay apart
  for (const c of cards) if (c.cls === "der") c.title = `${c.chip === "estimate" ? "Estimate" : "Sum"}: ${c.title}`;
  return self.chip(id, {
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

// ------------------------------------------------------------- page rendering

export class Page {
  constructor(ctx, id, url, title) {
    Object.assign(this, { ctx, id, url, title, refs: new Set(), terms: new Set(), cards: {} });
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
    const attrs = `class="cite cite-${c.cls}" data-card="${escapeHtml(id)}" aria-label="${escapeHtml(name)}"`;
    const inner = `${renderIcon(c.icon)}${c.count ? `<span class="cite-n" aria-hidden="true">${c.count}</span>` : ""}`;
    return c.url
      ? `<a ${attrs} href="${escapeHtml(c.url)}" target="_blank" rel="noopener">${inner}</a>`
      : `<button type="button" ${attrs}>${inner}</button>`;
  }

  // Markdown with our conventions -> HTML
  render(text, srcFile) {
    const { entities, FILE_ENTITY } = this.ctx;
    text = text.replace(/<!-- site: visual ([\w-]+) -->/g, (_, id) => {
      this.refs.add(`visual:${id}`);
      return renderVisual(this.ctx, id, this.id === `visual:${id}`);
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
    text = renderAnalysisBoxes(text);
    // A run of back-to-back citation tags renders as one chip whose card lists each source; pages of one document
    // share an entry. The source text keeps one tag per claim and page for the checks.
    text = text.replace(
      new RegExp(`(${TAG_RE.source}(?:\\s+${TAG_RE.source})*)([.,;:!?)]+)?`, "g"),
      (_, run, punct) => {
        // the punctuation after a chip stays on its line, so a comma can't wrap to the start of the next one
        const chip = renderCiteRun(this, run);
        return punct ? `<span class="cite-w">${chip}${punct}</span>` : chip;
      },
    );
    return this.linkMentions(md.render(text));
  }

  // Cards on existing entity links; first mention of each person and abbreviation gets a link or <abbr>
  linkMentions(html) {
    const { entities, termRes } = this.ctx;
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
    const any = new RegExp(`(^|[^\\w-])(${words.map(([w]) => escapeRegex(w)).join("|")})(?![\\w-])`, "gi");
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
        const id = `glossary:${toTermSlug(g.term)}`;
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
export function renderAnalysisBoxes(text) {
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

export function renderTable(head, rows) {
  return `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
    .join("")}</tbody></table>`;
}

// Derived figures as number tiles when there are at most 4 rows with short values; otherwise the table stays
export function renderNumberTiles(text) {
  return text.replace(/(^## Derived figures\s*\n)([\s\S]*?)(?=^## |(?![\s\S]))/m, (all, h, sec) => {
    const lines = sec.split("\n").filter((line) => line.startsWith("|"));
    if (lines.length < 3) return all;
    const cells = (line) =>
      line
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
        `<li class="tile"><span class="tile-value">${escapeHtml(r[v])}</span><span class="vh">: </span><span class="tile-label">${md.renderInline(r[0])}</span> ${tag(r)}</li>`,
    );
    const table = sec.slice(sec.indexOf(lines[0]), sec.indexOf(lines.at(-1)) + lines.at(-1).length);
    return h + sec.replace(table, `<ul class="tiles">${tiles.join("")}</ul>`);
  });
}

// A page's icon in Related pages and its card: its entity's, else by page (glossary:<term> counts as glossary);
// lists without a kind of their own (numbers, timeline, updates, quotes, about) keep the bookmark
const PAGE_ICON = {
  glossary: "term",
  guides: "guide",
  visuals: "chart",
  who: "person",
  tool: "calc",
};
export function getPageIcon(ctx, id) {
  return ctx.entities[id]?.icon || PAGE_ICON[id.split(":")[0]] || "topic";
}

// "Last updated" and the files a page is built from, at its foot
export function renderPageMeta(ctx, files) {
  const date = ctx.gitDate(files);
  return `<p>${date ? `Last updated ${formatApDate(date)} · ` : ""}Source on GitHub: ${files.map((f) => `<a href="${BLOB}${f}"><code>${f}</code></a> · <a href="${REPO}/commits/main/${f}">history</a>`).join(" · ")}</p>`;
}
