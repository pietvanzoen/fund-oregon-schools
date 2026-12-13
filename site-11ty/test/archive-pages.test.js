// The page builders (src/_includes/archive/pages/): the logic in them, on small fixtures. Not whole-page snapshots.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { glossaryPages } from "../src/_includes/archive/pages/glossary.js";
import { buildHome } from "../src/_includes/archive/pages/home.js";
import { listPages } from "../src/_includes/archive/pages/lists.js";
import { peoplePages } from "../src/_includes/archive/pages/people.js";

const base = {
  srcInfo: {},
  news: {},
  derived: {},
  dataRows: {},
  // the numbers page shows two charts; empty bars are the smallest thing visualHtml draws
  visuals: Object.fromEntries(
    ["funding-2027-29", "ssf-history"].map((id) => [id, { id, kind: "bars", title: id, column: "value", bars: [] }]),
  ),
  FILE_ENTITY: {},
  termRes: [],
  entities: {},
  gitDate: () => "",
  today: "2026-12-12",
  start: "",
  timeline: "| 2026-12-10 | Past | note |",
  updates: [],
  people: [],
  profiles: {},
  positions: [],
  options: [],
  decisions: {},
  glossaryAll: [],
  about: { data: { title: "About" }, content: "About text." },
  decisionsText: "",
  manifest: {},
  promises: [],
  questions: [],
  quotes: [],
  tables: { "ssf_history.csv": [], "reserves.csv": [], "qem_gap.csv": [] },
};

describe("glossary", () => {
  const term = (t) => ({ term: t, kind: "term", definition: "A fund.", source: "", tooltip: "A fund." });
  it("throws when two terms make one page", () =>
    assert.throws(
      () => glossaryPages({ ...base, glossaryAll: [term("State School Fund"), term("State school fund")] }, []),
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
  peoplePages(ctx, pages);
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
    listPages(ctx, pages);
    const html = pages.find((x) => x.id === "updates").body;
    const at = ["Newest", "Same day later row", "Same day first row", "Oldest"].map((t) => html.indexOf(t));
    assert.ok(at[0] > 0 && at.every((n, i) => i === 0 || n > at[i - 1]), at.join());
  });
});

describe("home", () => {
  const START = ["# Home title", "", "Intro.", "", "- x **Alpha:** the first → `topics/a.md`", ""].join("\n");
  const ctx = (timeline) => ({
    ...base,
    start: START,
    timeline,
    FILE_ENTITY: { "topics/a.md": "topic:a" },
    entities: { "topic:a": { kind: "Topic", icon: "topic", title: "Alpha", url: "/topics/a/", lines: [] } },
  });
  const rows = (...r) => r.map(([d, e]) => `| ${d} | ${e} | note |`).join("\n");
  it('picks "Coming up" as the first timeline row on or after today', () => {
    const html = buildHome(ctx(rows(["2026-12-10", "Past"], ["2026-12-12", "Today"], ["2027-01-05", "Later"]))).html;
    assert.match(
      html,
      /<h2 id="coming-up">Coming up<\/h2><p class="cu-event"><strong>Dec\. 12, 2026:<\/strong> Today note/,
    );
    assert.ok(!html.includes("Past") && !html.includes("Later"));
  });
  it("leaves Coming up out when every row is past", () =>
    assert.ok(!buildHome(ctx(rows(["2026-12-10", "Past"]))).html.includes("Coming up")));
});
