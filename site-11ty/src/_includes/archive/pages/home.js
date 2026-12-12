// The home page, from analysis/START.md.

import { esc, scrollTables } from "../../../assets/html.js";
import { icon } from "../../icons.js";
import { entities, FILE_ENTITY, LINKS } from "../entities.js";
import { pageMeta } from "../finish.js";
import { apDate, plain } from "../format.js";
import { csv, read } from "../load.js";
import { Page } from "../page.js";

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const TAGLINE = "Following the money behind Oregon's schools.";
const START_ICONS = ["decision", "dollar", "share", "school"]; // START.md's four entry points, in order

const cap = (t) => t[0].toUpperCase() + t.slice(1);
export function buildHome() {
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
