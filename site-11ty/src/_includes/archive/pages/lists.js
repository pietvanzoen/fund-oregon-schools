// pattern: functional core
// Pages built from data and lists, through the About page.

import path from "node:path";
import { escapeHtml } from "../../../assets/html.js";
import { renderIcon } from "../../icons.js";
import { BLOB, CONTACT, REPO, RESEARCH_ISSUES } from "../../site.js";
import { formatApDate, formatApMonth } from "../format.js";
import { Page } from "../page.js";
import { parseTimelineRows, renderFeedBox, renderTypeLabel, toIcsCalendar } from "../timeline.js";

// A Markdown table; cells may hold Markdown and citation tags
function renderMarkdownTable(head, rows) {
  return [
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
}

// The numbers: both charts, reserves, and every figure in the data files
function buildNumbersPage({ tables }, listPage) {
  const ssf = tables["ssf_history.csv"];
  const nice = (s) => s.replace(/_/g, " ");
  const text = `The state's own Quality Education Commission prices what Oregon schools need. These charts use its 2026 report.

<!-- site: visual funding-2027-29 -->

<!-- site: visual ssf-history -->

## Reserves

${tables["reserves.csv"]
  .map(
    (r) => `### ${r.fund}: about $${r.amount_billion.replace(/^~/, "")} billion (as of ${r.as_of})

**To use it:** ${r.conditions_to_use}. ${r.note} ${r.source}`,
  )
  .join("\n\n")}

More: \`topics/reserves.md\`.

## All figures

### Quality Education Model estimates

${renderMarkdownTable(
  ["Budget", "Report", "Measure", "$ billion", "Note", "Source"],
  tables["qem_gap.csv"].map((r) => [r.biennium, r.report, nice(r.measure), r.amount_billion, r.note, r.source]),
)}

### State School Fund history

${renderMarkdownTable(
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
function buildQuotesPage(ctx, pages) {
  const { entities, people, quotes } = ctx;
  const who = [...new Set(quotes.map((q) => q.person))];
  const p = new Page(ctx, "quotes", "/quotes/", "What they've said");
  const cards = quotes.map((q) => {
    const person = people.find((r) => r.name === q.person);
    const more = person
      ? ` · <a href="/people/${person.id}/">More on ${escapeHtml(q.person.split(" ").at(-1))}</a>`
      : "";
    const cite = p.render(q.cite, "people/quotes_all.jsonl").replace(/^<p>|<\/p>\n?$/g, "");
    return (
      `<li class="box quote-card" data-person="${escapeHtml(q.person)}"><blockquote>“${escapeHtml(q.quote)}”</blockquote>` +
      `<p class="who"><strong>${escapeHtml(q.person)}</strong>, ${escapeHtml(q.role || "")} · ${escapeHtml(q.date)}</p><p class="context">${escapeHtml(q.context || "")} ${cite}${more}</p></li>`
    );
  });
  p.body =
    `<p>Exact words from the officials who set Oregon's school funding and its rules: the Governor, the legislators who write the school budget, and state education leaders. Each has its source. Pick a person to filter.</p>` +
    `<div class="filters quote-filter" role="group" aria-label="Filter quotes by person" hidden><ul><li><button type="button" data-person="" aria-pressed="true">Everyone</button></li>` +
    who
      .map(
        (w) =>
          `<li><button type="button" data-person="${escapeHtml(w)}" aria-pressed="false">${escapeHtml(w)}</button></li>`,
      )
      .join("") +
    `</ul><p class="list-filter-n" aria-live="polite"></p></div>` +
    `<ul class="quotes">${cards.join("")}</ul>`;
  for (const r of people)
    if (quotes.some((q) => q.person === r.name)) {
      p.refs.add(`person:${r.id}`);
      p.card(`person:${r.id}`, entities[`person:${r.id}`]);
    }
  Object.assign(p, {
    sourceFile: ["analysis/people/quotes_all.jsonl"],
    seo: "What officials have said about Oregon school funding",
    module: "quotes",
    description:
      "Verbatim, dated and cited statements on K-12 funding from Gov. Tina Kotek, the legislators who write the school budget and state education leaders.",
  });
  pages.push(p);
}

// Timeline: upcoming rows first (soonest first), then past rows (newest first), each under a heading per year, split
// at build time; the source chips end the event (two columns, for phones); in each, minor rows are collapsed under the key ones (adr/20261218-1246-olis-calendar-action.md)
export function renderTimelineMarkdown(text, today) {
  const rows = parseTimelineRows(text);
  const block = rows.map((r) => r.line).join("\n");
  if (!text.includes(block)) throw new Error("timeline.md rows must form one contiguous table");
  // shortcut: a month-only date ("2026-08") counts as past once its month starts, until one needs to show all month
  const ahead = rows.filter((r) => r.date >= today);
  const past = rows.filter((r) => !ahead.includes(r)).reverse();
  // under a year heading the date drops its year, unless a range runs into the next one
  const when = (r, year) => {
    const d = r.date.length === 10 ? formatApDate(r.date, r.end) : formatApMonth(r.date);
    return `<span class="tl-date">${year && d.split(year).length === 2 ? d.replace(new RegExp(`,? ${year}$`), "") : d}</span>`;
  };
  const head = "| Date | Event |\n|---|---|\n";
  const rowsOf = (rs, year) => {
    const key = rs.filter((r) => !r.reason);
    const minor = rs.filter((r) => r.reason);
    return (
      (key.length
        ? `${head}${key.map((r) => `| ${when(r, year)} | ${renderTypeLabel(r.type)} ${r.event} ${r.source} |`).join("\n")}\n\n`
        : "") +
      (minor.length
        ? `<details class="tl-minor"><summary>${minor.length} minor meeting${minor.length > 1 ? "s" : ""}</summary>\n\n` +
          `${renderMarkdownTable(
            ["Date", "Meeting"],
            minor.map((r) => [
              when(r, year),
              `${renderTypeLabel(r.type)} ${r.event} *(Minor: ${r.reason}.)* ${r.source}`,
            ]),
          )}\n\n</details>\n\n`
        : "")
    );
  };
  // a heading per year, in the rows' order; the id prefix keeps a year under both sections unique
  const byYear = (rs, prefix) =>
    [...new Set(rs.map((r) => r.date.slice(0, 4)))]
      .map(
        (y) =>
          `### ${y} {#${prefix}${y}}\n\n${rowsOf(
            rs.filter((r) => r.date.startsWith(y)),
            y,
          )}`,
      )
      .join("");
  const out =
    (ahead.length ? `## Coming up\n\n${renderFeedBox()}\n\n${byYear(ahead, "up")}` : "") +
    `## What's happened\n\n${byYear(past, "y")}`.trimEnd();
  const table = `| Date | Type | Event | Source |\n|---|---|---|---|\n${block}`;
  if (!text.includes(table)) throw new Error("timeline.md's table must start | Date | Type | Event | Source |");
  return text.replace(table, out);
}

// The timeline page, and its calendar feeds of key rows ahead, all and committee meetings only (written by src/files.11ty.js, adr/20261218-0636-build-written-files.md)
function buildTimelinePage({ timeline, today, files }, listPage) {
  listPage("timeline", "/timeline/", "Timeline", renderTimelineMarkdown(timeline, today), ["analysis/timeline.md"], {
    seo: "Oregon K-12 funding timeline",
    wide: true,
    description:
      "Dated events in Oregon school funding: budgets, revenue forecasts, Quality Education Model reports, executive orders and the 2027-29 budget process.",
  });
  const rows = parseTimelineRows(timeline);
  files.push({ path: "/timeline.ics", text: toIcsCalendar(rows, today) });
  const meetings = rows.filter((r) => r.type === "Public meeting");
  files.push({ path: "/meetings.ics", text: toIcsCalendar(meetings, today, "committee meetings on K-12 funding") });
}

// Sources: every archived document by publisher, then the news records
function buildSourcesPage(ctx, pages) {
  const { manifest, news, srcInfo } = ctx;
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
  const when = (d) => (d.length === 10 ? formatApDate(d) : d.length === 7 ? formatApMonth(d) : d);
  const html = [
    `<p>Every document the analysis cites, by publisher: dated ones newest first, then the rest. <strong>Original</strong> opens the publisher's copy; <strong>Archived copy</strong> is the version saved in this repository, kept in case the original changes or disappears.</p>`,
    `<p class="list-filter" hidden><label for="list-filter">Filter documents and news</label><input id="list-filter" type="search" autocomplete="off" aria-describedby="list-filter-n"><span id="list-filter-n" class="list-filter-n" aria-live="polite"></span></p>`,
  ];
  for (const top of Object.keys(groups).sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))) {
    const name = SECTION_NAMES[top] || top;
    html.push(
      `<h2>${escapeHtml(name)}</h2><ul class="source-list">${groups[top]
        .sort(newest)
        .map((p) => {
          const r = manifest[p];
          return li(
            `<strong>${escapeHtml(srcInfo[p]?.title || path.basename(p))}</strong>${date(p) ? ` · ${when(date(p))}` : ""} · <a href="${escapeHtml(r.final_url || r.url)}">Original</a> · <a href="${escapeHtml(r.stored_at || `${BLOB}sources/${p}`)}">Archived copy</a> <span class="muted">${escapeHtml(p)}</span>`,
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
          `<strong><a href="${escapeHtml(r.url)}">${escapeHtml(r.title || r.id)}</a></strong> · ${escapeHtml(r.outlet || "")}, ${when(r.date || "")}<br>${escapeHtml(r.summary || "")}`,
        ),
      )
      .join("")}</ul>`,
  );
  html.push(
    `<h2>Portland Public Schools archive</h2><p>Portland-specific material lives in the <a href="https://github.com/timaelliott/save-our-schools">PPS research archive</a>.</p>`,
  );
  const p = new Page(ctx, "sources", "/sources/", "Sources");
  p.body = html.join("\n");
  Object.assign(p, {
    sourceFile: ["sources/_manifest.jsonl", "sources/news/index.jsonl"],
    boxes: true,
    seo: "Primary sources",
    module: "list-filter",
    description:
      "Every document in the Oregon K-12 funding archive: budgets, legislative hearing documents, Quality Education Model reports, forecasts and news.",
  });
  pages.push(p);
}

// What's new: updates.csv, newest first (same date: the later row first)
function buildUpdatesPage({ updates }, listPage) {
  const updatesSorted = updates
    .map((r, i) => [r, i])
    .sort((a, b) => b[0].date.localeCompare(a[0].date) || b[1] - a[1])
    .map(([r]) => r);
  const updateItem = (r) =>
    `- **${formatApDate(r.date)}:** ${r.text}${r.page ? ` → \`${r.page}\`` : ""}${r.pr ? ` · [#${r.pr}](${REPO}/pull/${r.pr})` : ""}`;
  listPage(
    "updates",
    "/updates/",
    "What's new",
    "New research, data and corrections in this archive, newest first. Each entry says what changed for readers, links to it and to the change on GitHub. Changes to how the site looks and works are listed at the end.\n\n" +
      Object.entries(
        Object.groupBy(
          updatesSorted.filter((r) => r.kind !== "site"),
          (r) => formatApMonth(r.date),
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
}

// About this site: hand-written, the only page that may say "we" (STYLE.md)
function buildAboutPage({ about }, listPage) {
  const { data, content } = about;
  const p = listPage("about", "/about/", data.title || "About this site", content, ["website/about.md"], {
    boxes: false,
    description: data.description,
    srcFile: "about.md",
  });
  // The sample pills in the text get the same icons as real ones
  const ICON = { src: "doc", news: "news", der: "calc", pps: "archive", vid: "video" };
  p.body = p.body.replace(/<span class="cite cite-(\w+)">/g, (m, k) => `${m}${renderIcon(ICON[k] || "doc")}`);
}

// Retired pages: noindex stubs say where the content went (adr/20261214-2307-mechanisms-proposals-bills-replace-decisions.md)
function buildRetiredPages(listPage) {
  const ADR = "adr/20261214-2307-mechanisms-proposals-bills-replace-decisions.md";
  const stub = (id, title, text) => {
    const p = listPage(id, `/${id}/`, title, `This page has been retired. ${text}`, [ADR], { boxes: false });
    p.noindex = true;
  };
  stub(
    "decisions",
    "What's being decided",
    "Its content moved to the topic pages: [the Governor's budget](/topics/grb-2027-29/), [reserves](/topics/reserves/), [the Quality Education Model](/topics/quality-education-model/) and [the funding formula](/topics/formula/). Each person's stances and proposals are on their page, listed under [Who decides](/who-decides/).",
  );
  stub(
    "questions",
    "Questions",
    `Open research questions are now the issues labelled research on [GitHub](${RESEARCH_ISSUES}), and answers go onto the [topic pages](/topics/). Have a question? Email [${CONTACT}](mailto:${CONTACT}).`,
  );
  stub(
    "promises",
    "Promises tracker",
    "The Governor's goals and orders are on [Gov. Kotek's page](/people/kotek/) and in [the Governor's budget](/topics/grb-2027-29/) topic, and the SB 141 targets are in [SB 141 accountability](/topics/sb141-accountability/).",
  );
}

export function buildListPages(ctx, pages) {
  // One generated page: Markdown through the same rendering as topics, sections as cards
  function listPage(id, url, title, text, files, { seo, description, boxes = true, wide = false, srcFile } = {}) {
    const p = new Page(ctx, id, url, title);
    // the chart's citation tags stay raw here: render turns them into pills with the rest of the page
    p.body = p.render(text, srcFile || path.posix.relative("analysis", files[0]));
    Object.assign(p, { sourceFile: files, seo, description, boxes, wide });
    pages.push(p);
    return p;
  }
  buildRetiredPages(listPage);
  buildNumbersPage(ctx, listPage);
  buildQuotesPage(ctx, pages);
  buildTimelinePage(ctx, listPage);
  buildSourcesPage(ctx, pages);
  buildUpdatesPage(ctx, listPage);
  buildAboutPage(ctx, listPage);
}
