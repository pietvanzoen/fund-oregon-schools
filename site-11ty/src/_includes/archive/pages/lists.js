// Pages built from the decision files, data and lists, through the About page.

import path from "node:path";
import matter from "@11ty/gray-matter";
import { esc, STACK } from "../../../assets/html.js";
import { icon } from "../../icons.js";
import { BLOB, REPO } from "../../site.js";
import { entities } from "../entities.js";
import { apDate, apMonth } from "../format.js";
import { csv, decisions, jsonl, manifest, news, options, people, positions, read, srcInfo } from "../load.js";
import { Page } from "../page.js";

export function listPages(pages) {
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
      throw new Error(
        `decisions.md has ${n} decision markers; decisions.csv has ${Object.keys(decisions).length} rows`,
      );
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
}
