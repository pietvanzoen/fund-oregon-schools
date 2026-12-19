// The page builders (src/_includes/archive/pages/): the logic in them, on small fixtures. Not whole-page snapshots.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildGlossaryPages } from "../src/_includes/archive/pages/glossary.js";
import { buildHome } from "../src/_includes/archive/pages/home.js";
import { buildListPages, renderTimelineMarkdown } from "../src/_includes/archive/pages/lists.js";
import { buildPeoplePages } from "../src/_includes/archive/pages/people.js";

const base = {
  srcInfo: {},
  news: {},
  derived: {},
  dataRows: { "data/x/1": { id: "1", value: "1", unit: "$M", source: "" } },
  // the numbers page shows two charts; one bar is the smallest thing visualHtml draws
  visuals: Object.fromEntries(
    ["funding-2027-29", "ssf-history"].map((id) => [
      id,
      { id, kind: "bars", title: id, column: "value", bars: [{ label: "A", ref: "data/x/1" }] },
    ]),
  ),
  FILE_ENTITY: {},
  termRes: [],
  entities: {},
  gitDate: () => "",
  today: "2026-12-12",
  start: "",
  timeline: "| Date | Type | Event | Source |\n|---|---|---|---|\n| 2026-12-10 | Key dates | Past | note |",
  updates: [],
  people: [],
  profiles: {},
  positions: [],
  proposals: [],
  mechanisms: [],
  glossaryAll: [],
  about: { data: { title: "About" }, content: "About text." },
  manifest: {},
  quotes: [],
  tables: { "ssf_history.csv": [], "reserves.csv": [], "qem_gap.csv": [] },
  files: [],
};

describe("glossary", () => {
  const term = (t) => ({ term: t, kind: "term", definition: "A fund.", source: "", tooltip: "A fund." });
  const one = (g, ctx = {}) => {
    const pages = [];
    buildGlossaryPages(
      { ...base, ...ctx, glossaryAll: [{ source: "", tooltip: "", full_name: "", topics: "", ...g }] },
      pages,
    );
    return pages[0];
  };
  const qem = { term: "QEM", full_name: "Quality Education Model", kind: "acronym" };
  it("describes an acronym by its full name, the acronym and its tooltip", () =>
    assert.equal(
      one({ ...qem, tooltip: "Quality Education Model: the state's estimate", definition: "Long text." }).description,
      "Quality Education Model (QEM): the state's estimate.",
    ));
  it("falls back to the definition when the tooltip is only the name", () =>
    assert.equal(
      one({
        term: "DOR",
        full_name: "Oregon Department of Revenue",
        kind: "acronym",
        tooltip: "Oregon Department of Revenue",
        definition: "The state agency that assesses property. It publishes a history [SRC:x.pdf p.4].",
      }).description,
      "Oregon Department of Revenue (DOR): the state agency that assesses property. It publishes a history.",
    ));
  it("keeps whole sentences up to 160 characters, and doesn't split at Aug. or e.g.", () => {
    const s1 = "A plan for members hired after Aug. 29, 2003, e.g. Teachers.";
    const s2 = `X${"x".repeat(159 - s1.length)}.`; // s1, a space and s2 make 162, over the 154 left after "Plan: "
    assert.equal(
      one({ term: "plan", kind: "term", definition: `${s1} ${s2} Third one.` }).description,
      `Plan: a ${s1.slice(2)}`,
    );
    assert.equal(
      one({ term: "plan", kind: "term", definition: `${s1} Short. ${s2}` }).description,
      `Plan: a ${s1.slice(2)} Short.`,
    );
  });
  it("clips a first sentence over 160 characters", () => {
    const d = one({ term: "t", kind: "term", definition: `${"word ".repeat(40)}end.` }).description;
    assert.ok(d.length <= 160 && d.endsWith("…"), d);
  });
  const topicCtx = {
    entities: {
      "topic:a": { title: "Topic A", url: "/topics/a/", description: "What A finds." },
      "topic:b": { title: "Topic B", url: "/topics/b/", description: "B." },
      "guide:g": { title: "The guide", url: "/guides/g/" },
    },
  };
  it("adds a Read more box: the first topic with its description, the rest, and the first guide", () => {
    const b = one({ ...qem, definition: "D.", topics: "a; b" }, topicCtx).body;
    const box = b.slice(b.indexOf('class="box readmore"'));
    assert.ok(box.includes('href="/topics/a/"') && box.includes("What A finds."), box);
    assert.ok(box.split("Also explained in")[1].includes('href="/topics/b/"'), box);
    assert.ok(box.includes('href="/guides/g/"'), box);
  });
  it("picks the guide that walks through the main topic", () => {
    const ctx = { entities: { ...topicCtx.entities, "guide:h": { title: "H", url: "/guides/h/", topics: ["b"] } } };
    assert.ok(one({ ...qem, definition: "D.", topics: "b" }, ctx).body.includes('href="/guides/h/"'));
    assert.ok(one({ ...qem, definition: "D.", topics: "a" }, ctx).body.includes('href="/guides/g/"'));
  });
  it("caps a long tooltip, doesn't end at a semicolon, and lowercases a common first word", () => {
    const long = one({ ...qem, tooltip: `${"word ".repeat(40)}end`, definition: "D." }).description;
    assert.ok(long.length <= 160 && long.endsWith("…"), long);
    const semi = one({ term: "rate", kind: "term", definition: `Money for schools; ${"y ".repeat(90)}z. Second.` });
    assert.ok(
      semi.description.startsWith("Rate: money for schools; y y") && semi.description.endsWith("…"),
      semi.description,
    );
    assert.equal(
      one({ term: "fund", kind: "term", definition: "State School Fund money. More." }).description,
      "Fund: State School Fund money. More.",
    );
    assert.equal(
      one({ term: "ADM", full_name: "average daily membership", kind: "acronym", tooltip: "x", definition: "D." })
        .description,
      "Average daily membership (ADM): x.",
    );
  });
  it("shows only the guide when a term has no topics", () => {
    const b = one({ ...qem, definition: "D." }, topicCtx).body;
    assert.ok(b.includes('href="/guides/g/"') && !b.includes("/topics/") && !b.includes("Also explained in"), b);
  });
  it("throws on a topic that doesn't exist", () =>
    assert.throws(() => one({ ...qem, definition: "D.", topics: "nope" }, topicCtx), /QEM: topic nope/));
  it("throws when two terms make one page", () =>
    assert.throws(
      () => buildGlossaryPages({ ...base, glossaryAll: [term("State School Fund"), term("State school fund")] }, []),
      /two terms make the page \/glossary\/state-school-fund\//,
    ));
});

describe("people", () => {
  const jo = {
    id: "jo",
    name: "Jo Doe",
    office: "Senate",
    district: "5",
    party: "D",
    area: "Salem",
    role_2025_26: "Co-chair",
    role_2027: "",
    source: "",
    official_page: "",
  };
  const ctx = {
    ...base,
    people: [jo],
    entities: {
      "person:jo": {
        kind: "Person",
        icon: "person",
        title: "Sen. Jo Doe",
        url: "/people/jo/",
        lines: [],
        name: "Jo Doe",
      },
    },
  };
  const pages = [];
  buildPeoplePages(ctx, pages);
  const p = pages.find((x) => x.id === "person:jo");
  it("boxes a person with no profile and marks the page a stub", () => {
    assert.ok(p.stub);
    assert.ok(p.body.includes('<p class="box no-profile">The archive has no profile of this person yet.'));
    assert.equal(p.sourceFile, "analysis/people/people.csv");
  });
  it("describes them from people.csv", () =>
    assert.equal(
      p.description,
      "Sen. Jo Doe (Democrat, Senate District 5, Salem): Co-chair. Their part in Oregon's school budget, cited.",
    ));
});

describe("people's stances and proposals", () => {
  const person = (id) => ({
    id,
    name: id.toUpperCase(),
    office: "Senate",
    district: "",
    party: "",
    area: "",
    role_2025_26: "",
    role_2027: "",
    source: "",
    official_page: "",
  });
  const entity = (id) => ({ kind: "Person", icon: "person", title: id, url: `/people/${id}/`, lines: [], name: id });
  const ctx = {
    ...base,
    people: [person("jo"), person("al")],
    entities: { "person:jo": entity("jo"), "person:al": entity("al") },
    mechanisms: [
      { id: "m1", name: "Fund One", page: "t1" },
      { id: "m2", name: "Fund Two", page: "t2" },
    ],
    positions: [
      { actor: "jo", date: "2026-05", stance: "Jo's stance", venue: "remarks", mechanisms: "m1;m2", source: "" },
      { actor: "Some Org", date: "2026-06", stance: "Org stance", venue: "letter", mechanisms: "m1", source: "" },
    ],
    proposals: [
      {
        id: "p1",
        proposed_by: "jo",
        date: "2026-11",
        proposal: "Jo's idea",
        mechanisms: "m2",
        amount: "$5M",
        source: "",
      },
      {
        id: "p2",
        proposed_by: "al; jo",
        date: "2026-12",
        proposal: "Joint idea",
        mechanisms: "m1",
        amount: "",
        source: "",
      },
      {
        id: "p3",
        proposed_by: "Some Org",
        date: "2026-07",
        proposal: "Org idea",
        mechanisms: "m1",
        amount: "",
        source: "",
      },
    ],
  };
  const pages = [];
  buildPeoplePages(ctx, pages);
  const body = (id) => pages.find((x) => x.id === `person:${id}`).body;
  it("lists a person's own stances with the topic pages of the mechanisms they bear on", () => {
    assert.ok(body("jo").includes("Jo&#39;s stance") || body("jo").includes("Jo's stance"));
    assert.ok(body("jo").includes('<a href="/topics/t1/">Fund One</a>, <a href="/topics/t2/">Fund Two</a>'));
    assert.ok(!body("jo").includes("Org stance") && !body("al").includes("Positions"));
  });
  it("lists the proposals whose proposed_by names the person, alone or among several", () => {
    assert.ok(body("jo").includes("Jo's idea") || body("jo").includes("Jo&#39;s idea"));
    assert.ok(body("jo").includes("Joint idea") && body("al").includes("Joint idea"));
    assert.ok(!body("jo").includes("Org idea") && !body("al").includes("Jo&#39;s idea"));
  });
});

describe("retired pages", () => {
  const pages = [];
  buildListPages(base, pages);
  for (const id of ["decisions", "questions", "promises"])
    it(`/${id}/ is a noindex stub that says where its content went`, () => {
      const p = pages.find((x) => x.id === id);
      assert.ok(p.noindex);
      assert.match(p.body, /This page has been retired\./);
      assert.match(p.body, /<a href="\//);
    });
  it("/questions/ points to the open research issues on GitHub", () =>
    assert.ok(pages.find((x) => x.id === "questions").body.includes("label%3Aresearch")));
});

describe("timeline", () => {
  it("keeps the end month of a range across months", () => {
    const pages = [];
    buildListPages(
      {
        ...base,
        timeline:
          "| Date | Type | Event | Source |\n|---|---|---|---|\n| 2027-01-30 to 02-02 | Key dates | Session | note |",
      },
      pages,
    );
    assert.match(pages.find((x) => x.id === "timeline").body, /<h3>2027[^<]*<\/h3>[\s\S]*>Jan\. 30-Feb\. 2</);
  });
  it("groups both sections by year, what's happened newest first, and keeps each date on one line", () => {
    const pages = [];
    const text =
      "| Date | Type | Event | Source |\n|---|---|---|---|\n| 2025-03-01 | Money | Old | note |\n| 2026-02-01 | Money | Newer | note |\n| 2026-12-20 | Money | Ahead | note |";
    buildListPages({ ...base, timeline: text }, pages);
    const body = pages.find((x) => x.id === "timeline").body;
    const past = body.split(/What\S{1,5}s happened/)[1];
    assert.ok(past.indexOf("<h3>2026") < past.indexOf("Newer") && past.indexOf("Newer") < past.indexOf("<h3>2025"));
    assert.ok(past.indexOf("<h3>2025") < past.indexOf("Old"));
    assert.match(past, /<span class="tl-date">Feb\. 1<\/span>/);
    const up = body.split(/What\S{1,5}s happened/)[0];
    assert.ok(up.indexOf("<h3>2026") < up.indexOf("Ahead")); // coming up is grouped by year too
    assert.match(up, /<span class="tl-date">Dec\. 20<\/span>/);
  });
  it("leaves a key row that isn't a public meeting out of the meetings feed", () => {
    const files = [];
    const text = "| Date | Type | Event | Source |\n|---|---|---|---|\n| 2026-12-20 | Money | Budget | note |";
    buildListPages({ ...base, timeline: text, files }, []);
    assert.ok(!files.find((f) => f.path === "/meetings.ics").text.includes("BEGIN:VEVENT"));
    assert.ok(files.find((f) => f.path === "/timeline.ics").text.includes("BEGIN:VEVENT"));
  });
  it("collapses minor rows under each section, with their reason, and offers the feed's subscribe buttons", () => {
    const pages = [];
    const minor = (d) => `| ${d} | Public meeting | Committee meets: Media (minor: no K-12 funding item) | note |`;
    const text = `| Date | Type | Event | Source |\n|---|---|---|---|\n${minor("2026-12-01")}\n| 2026-12-20 | Public meeting | Key | note |\n${minor("2026-12-21")}`;
    const files = [];
    buildListPages({ ...base, timeline: text, files }, pages);
    const body = pages.find((x) => x.id === "timeline").body;
    const [ahead, past] = body.split(/What\S{1,5}s happened/);
    // the feed holds the key row ahead only
    const ics = files.find((f) => f.path === "/timeline.ics").text;
    assert.equal(ics.match(/BEGIN:VEVENT/g).length, 1);
    assert.match(ics, /SUMMARY:Key/);
    // the meetings feed: key public meetings ahead, with its own buttons
    const meetings = files.find((f) => f.path === "/meetings.ics").text;
    assert.equal(meetings.match(/BEGIN:VEVENT/g).length, 1);
    assert.match(meetings, /X-WR-CALNAME:Oregon Ed Trail: committee meetings on K-12 funding/);
    assert.match(ahead, /href="webcal:\/\/oregonedtrail\.org\/meetings\.ics"/);
    assert.match(ahead, /<span class="tl-type tl-public-meeting">Public meeting<\/span> Key/);
    assert.match(ahead, /href="webcal:\/\/oregonedtrail\.org\/timeline\.ics"/);
    assert.match(
      ahead,
      /href="https:\/\/calendar\.google\.com\/calendar\/r\?cid=webcal%3A%2F%2Foregonedtrail\.org%2Ftimeline\.ics"/,
    );
    assert.match(ahead, /<details class="tl-minor"><summary>1 minor meeting<\/summary>/);
    assert.match(ahead, /Media <em>\(Minor: no K-12 funding item\.\)<\/em>/);
    assert.ok(ahead.indexOf("Key") < ahead.indexOf("tl-minor"));
    assert.match(past, /<details class="tl-minor"><summary>1 minor meeting<\/summary>/);
    assert.ok(!body.includes("(minor:"));
  });
});

describe("What's new", () => {
  const ctx = {
    ...base,
    updates: [
      { date: "2026-01-05", kind: "research", text: "Oldest", page: "", pr: "" },
      { date: "2026-02-01", kind: "research", text: "Same day first row", page: "", pr: "" },
      { date: "2026-02-01", kind: "research", text: "Same day later row", page: "", pr: "" },
      { date: "2026-03-09", kind: "research", text: "Newest", page: "", pr: "" },
    ],
  };
  it("lists newest first, and the later row first on one date", () => {
    const pages = [];
    buildListPages(ctx, pages);
    const html = pages.find((x) => x.id === "updates").body;
    const at = ["Newest", "Same day later row", "Same day first row", "Oldest"].map((t) => html.indexOf(t));
    assert.ok(at[0] > 0 && at.every((n, i) => i === 0 || n > at[i - 1]), at.join());
  });
});

describe("home", () => {
  it("throws, naming START.md, when it has no # title", () =>
    assert.throws(() => buildHome({ ...base, start: "No title" }), /analysis\/START\.md: no # title/));
  it("throws, naming START.md and the line, on an entry point that isn't **Name:** text → `file`", () =>
    assert.throws(
      () => buildHome({ ...base, start: "# T\n\nIntro.\n\n- x Alpha, no arrow\n" }),
      /analysis\/START\.md: entry point "x Alpha, no arrow"/,
    ));
  it("throws, naming START.md, on an entry point to a file with no page", () =>
    assert.throws(
      () => buildHome({ ...base, start: "# T\n\nIntro.\n\n- x **A:** a → `nope.md`\n" }),
      /analysis\/START\.md: entry point nope\.md has no page/,
    ));
  const START = ["# Home title", "", "Intro.", "", "- x **Alpha:** the first → `topics/a.md`", ""].join("\n");
  const ctx = (timeline) => ({
    ...base,
    start: START,
    timeline,
    FILE_ENTITY: { "topics/a.md": "topic:a" },
    entities: { "topic:a": { kind: "Topic", icon: "topic", title: "Alpha", url: "/topics/a/", lines: [] } },
  });
  const rows = (...r) => r.map(([d, e]) => `| ${d} | Key dates | ${e} | note |`).join("\n");
  it('picks "Coming up" as the first timeline row on or after today', () => {
    const html = buildHome(ctx(rows(["2026-12-10", "Past"], ["2026-12-12", "Today"], ["2027-01-05", "Later"]))).html;
    assert.match(
      html,
      /<h2 id="coming-up">Coming up<\/h2><p class="cu-event"><strong>Dec\. 12, 2026:<\/strong> Today note/,
    );
    assert.ok(!html.includes("Past") && !html.includes("Later"));
  });
  it("skips minor rows", () => {
    const html = buildHome(
      ctx(rows(["2026-12-12", "Small (minor: no K-12 funding item)"], ["2026-12-13", "Big"])),
    ).html;
    assert.match(html, /<strong>Dec\. 13, 2026:<\/strong> Big note/);
    assert.ok(!html.includes("Small"));
  });
  it("keeps the end month of a range across months", () =>
    assert.match(
      buildHome(ctx(rows(["2027-01-30 to 02-02", "Session"]))).html,
      /<strong>Jan\. 30-Feb\. 2, 2027:<\/strong>/,
    ));
  it("leaves Coming up out when every row is past", () =>
    assert.ok(!buildHome(ctx(rows(["2026-12-10", "Past"]))).html.includes("Coming up")));
  const guide = {
    kind: "Guide",
    icon: "guide",
    title: "Gee",
    url: "/guides/g/",
    lines: [],
    description: "About gee.",
    text: `# Gee\n\nIntro [SRC:x.pdf p.1].\n\n## 1. First step {#first}\n\n${"word ".repeat(397)}\n\n## 2. Second's step\n\n## Where to go next\n`,
  };
  const withGuide = (start) =>
    buildHome({
      ...ctx(rows(["2026-12-10", "Past"])),
      start,
      FILE_ENTITY: { "topics/a.md": "topic:a", "guides/g.md": "guide:g" },
      entities: { ...ctx("").entities, "guide:g": guide },
    });
  it("lists each guide with its numbered steps and a reading time at 200 words a minute", () => {
    const { html } = withGuide(START);
    assert.match(html, /Guide · 2 steps · about 2 minutes/);
    assert.match(
      html,
      /<h3 class="g-title"><a href="\/guides\/g\/"[^>]*>Gee<\/a><\/h3><p class="g-desc">About gee\.<\/p>/,
    );
    assert.match(html, /<ol class="g-steps"><li>First step<\/li><li>Second&#39;s step<\/li><\/ol>/);
  });
  it("turns a hero paragraph of links into buttons, the first one primary, and an image into the hero's art", () => {
    const start = START.replace(
      "Intro.",
      "Intro.\n\n[Go](guides/g.md) · [Also](about.md)\n\n![A drawing](/assets/hero.png)",
    );
    const { hero } = withGuide(start);
    assert.match(
      hero,
      /<p class="cta"><a class="cta-1" href="\/guides\/g\/"[^>]*>Go<\/a><a class="cta-2" href="\/about\/">Also<\/a><\/p>/,
    );
    assert.match(hero, /<div class="hero-art"><img src="\/assets\/hero.png" alt="A drawing"/);
    assert.match(hero, /class="hero has-art"/);
    assert.ok(!withGuide(START).hero.includes("has-art"));
  });
});

describe("renderTimelineMarkdown", () => {
  const head = "| Date | Type | Event | Source |\n|---|---|---|---|\n";
  const text = `# T\n\n${head}| 2026-08 | Key dates | A | s |\n| 2026-11-16 | Money | B | s |\n| 2026-12-01 to 12-05 | Districts | C | s |\n\nEnd\n`;
  it("splits rows at today, puts past rows newest first under year headings and writes AP dates", () => {
    const md = renderTimelineMarkdown(text, "2026-12-01");
    assert.ok(md.startsWith("# T\n\n## Coming up\n\n"));
    assert.ok(md.endsWith("\n\nEnd\n"));
    assert.match(
      md,
      /<span class="tl-date">Dec\. 1-5<\/span> \| <span class="tl-type tl-districts">Districts<\/span> C s \|/,
    );
    assert.ok(!md.includes("| Source |")); // the source ends the event: two columns
    const past = md.slice(md.indexOf("## What's happened"));
    assert.match(past, /### 2026 \{#y2026\}/);
    const up = md.slice(0, md.indexOf("## What's happened"));
    assert.match(up, /### 2026 \{#up2026\}/);
    assert.ok(past.indexOf("Nov. 16<") < past.indexOf("August<"));
  });
  it("throws on a table without the Type column", () =>
    assert.throws(
      () =>
        renderTimelineMarkdown(
          "| Date | Event | Source |\n|---|---|---|\n| 2026-08 | Key dates | A | s |",
          "2026-12-01",
        ),
      /must start \| Date \| Type/,
    ));
  it("keeps both years on a range ahead that runs into the next year", () =>
    assert.match(
      renderTimelineMarkdown(`${head}| 2026-12-30 to 01-02 | Key dates | R | s |\n`, "2026-12-01"),
      /### 2026 \{#up2026\}[\s\S]*Dec\. 30, 2026-Jan\. 2, 2027/,
    ));
  it("leaves out Coming up when nothing is ahead", () =>
    assert.ok(!renderTimelineMarkdown(text, "2027-01-01").includes("Coming up")));
});
