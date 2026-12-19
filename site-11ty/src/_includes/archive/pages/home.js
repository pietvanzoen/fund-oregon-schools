// pattern: functional core
// The home page, from analysis/START.md.

import { escapeHtml, renderScrollTables } from "../../../assets/html.js";
import { renderIcon } from "../../icons.js";
import { TAGLINE } from "../../site.js";
import { LINKS } from "../entities.js";
import { formatApDate, TAG_RE, toPlainText } from "../format.js";
import { Page, renderPageMeta } from "../page.js";
import { parseTimelineRows } from "../timeline.js";

const START_ICONS = ["decision", "dollar", "share", "school"]; // START.md's four entry points, in order

function toCapitalized(t) {
  return t[0].toUpperCase() + t.slice(1);
}
function throwStartError(what) {
  throw new Error(`analysis/START.md: ${what}`);
}
export function buildHome(ctx) {
  const { start, timeline, today, updates, entities, FILE_ENTITY } = ctx;
  const p = new Page(ctx, "home", "/", "");
  const inline = (t) =>
    p
      .render(t, "START.md")
      .trim()
      .replace(/^<p>([\s\S]*)<\/p>$/, "$1");
  const [, title] = start.match(/^# (.+)$/m) || throwStartError("no # title");
  p.title = title.trim();

  // Top band: the paragraphs between the title and the first list (the masthead already shows the tagline)
  const intro = start
    .split(/^# .+$/m)[1]
    .split(/^- /m)[0]
    .split(/\n\s*\n/)
    .map((t) => t.trim())
    .filter(Boolean)
    .filter((t) => toPlainText(t) !== `${TAGLINE}.`);
  // A paragraph of only links is the hero's buttons (the first one primary); an image is the hero's illustration
  const isCta = (t) => /^(\[[^\]]+\]\([^)]+\)\s*·?\s*)+$/.test(t);
  const cta = (t) => {
    let n = 0;
    return `<p class="cta">${inline(t.replace(/\)\s*·\s*\[/g, ") ["))
      .replace(/>\s+</g, "><")
      .replace(/<a /g, () => `<a class="cta-${n++ ? 2 : 1}" `)}</p>`;
  };
  const art = intro.find((t) => t.startsWith("!["));
  const hero =
    `<section class="hero${art ? " has-art" : ""}"><div class="wrap"><div class="hero-text"><h1>${escapeHtml(p.title)}</h1>` +
    intro
      .filter((t) => t !== art)
      .map((t) => (isCta(t) ? cta(t) : `<p class="${t.startsWith("Run by ") ? "run-by" : "lead"}">${inline(t)}</p>`))
      .join("") +
    `</div>${art ? `<div class="hero-art">${inline(art)}</div>` : ""}</div></section>`;

  // Coming up: the next key row of timeline.md dated today or later
  const next = parseTimelineRows(timeline).find((r) => r.date.length === 10 && r.date >= today && !r.reason);
  const coming = next
    ? `<section class="coming-up" aria-labelledby="coming-up">${renderIcon("calendar", "i cu-icon")}<div class="cu-text">` +
      `<h2 id="coming-up">Coming up</h2><p class="cu-event"><strong>${formatApDate(next.date, next.end)}:</strong> ${inline(`${next.event} ${next.source}`)}</p></div>` +
      `<p class="cu-more"><a href="/timeline/">All dates</a></p></section>`
    : "";

  // Go deeper: START.md's four entry points as cards
  const starts = start
    .split(/^- /m)
    .slice(1, 5)
    .map((b) => b.split("\n\n")[0].replace(/\n\s+/g, " ").trim())
    .map((b, i) => {
      const [, name, desc, ref] =
        b.match(/^\S+\s+\*\*(.+?):\*\*\s*(.+?)\s*→\s*`([^`]+)`/) ||
        throwStartError(`entry point "${b}" isn't **Name:** text → \`file\``);
      const ent = FILE_ENTITY[ref] && entities[FILE_ENTITY[ref]];
      const url = ent ? ent.url : (LINKS[ref] || throwStartError(`entry point ${ref} has no page`))[1];
      if (ent) p.card(FILE_ENTITY[ref], ent);
      return `<li class="start-card"><a href="${url}"${ent ? ` data-card="${FILE_ENTITY[ref]}"` : ""}>${renderIcon(START_ICONS[i] || "topic", "i start-icon")}${escapeHtml(name)}</a><p>${inline(toCapitalized(desc))}</p></li>`;
    });

  // What's new: the latest three research or correction rows of updates.csv, newest first (same date: the later row first)
  const ups = updates
    .map((r, i) => [r, i])
    .filter(([r]) => r.kind !== "site")
    .sort((a, b) =>
      (b[0].date + String(b[1]).padStart(5, "0")).localeCompare(a[0].date + String(a[1]).padStart(5, "0")),
    )
    .slice(0, 3)
    .map(([r]) => `<li class="box update"><p class="up-date">${formatApDate(r.date)}</p><p>${inline(r.text)}</p></li>`);

  // Start with a guide: every guide, with its numbered steps and a reading time at 200 words a minute
  const guides = Object.entries(entities)
    .filter(([, e]) => e.kind === "Guide")
    .map(([id, g]) => {
      p.card(id, g);
      const steps = [...g.text.matchAll(/^## \d+\. (.+?)(?:\s*\{#[\w-]+\})?$/gm)].map((m) => m[1]);
      const words =
        g.text
          .replace(TAG_RE, "")
          .replace(/\{#[\w-]+\}/g, "")
          .match(/[\p{L}\p{N}]+/gu)?.length || 0;
      const mins = Math.max(1, Math.round(words / 200));
      return (
        `<li class="guide-card"><p class="g-kicker">${renderIcon("guide")}Guide · ${steps.length} step${steps.length === 1 ? "" : "s"} · about ${mins} minute${mins > 1 ? "s" : ""}</p>` +
        `<h3 class="g-title"><a href="${g.url}" data-card="${id}">${escapeHtml(g.title)}</a></h3><p class="g-desc">${escapeHtml(g.description || "")}</p>` +
        `<ol class="g-steps">${steps.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ol></li>`
      );
    });

  p.html =
    coming +
    (guides.length
      ? `<section class="home-sec" aria-labelledby="guides"><h2 id="guides">Start with a guide</h2><ul class="guide-cards">${guides.join("")}</ul><p class="sec-more"><a href="/guides/">All guides</a></p></section>`
      : "") +
    `<section class="home-sec" aria-labelledby="go-deeper"><h2 id="go-deeper">Go deeper</h2><ul class="start-cards">${starts.join("")}</ul><p class="sec-more"><a href="/topics/">All topics</a></p></section>` +
    `<section class="home-sec" aria-labelledby="latest-updates"><h2 id="latest-updates">What's new</h2><ol class="updates">${ups.join("")}</ol><p class="sec-more"><a href="/updates/">All updates</a></p></section>`;
  p.html = renderScrollTables(p.html, p.title);
  p.hero = hero;
  p.meta = renderPageMeta(ctx, ["analysis/START.md"]);
  return p;
}
