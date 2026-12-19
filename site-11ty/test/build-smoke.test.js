// Builds the real archive and names every builder or visual that throws and every page without a description, so
// one bad file doesn't hide the next (#433). The site build stays the full check.
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { parse } from "csv-parse/sync";
import { BUILDERS, build, buildContext } from "../src/_includes/archive/build.js";
import { load } from "../src/_includes/archive/load.js";
import { buildGuidePages } from "../src/_includes/archive/pages/guides.js";
import { buildTopicPages } from "../src/_includes/archive/pages/topics.js";
import { renderVisual } from "../src/_includes/archive/visuals/index.js";

const archive = load();
const ctx = buildContext(archive);

const fails = (items, run) =>
  items.flatMap((x) => {
    try {
      run(x);
      return [];
    } catch (e) {
      return [`${x.name || x}: ${e.message}`];
    }
  });

// Builders that make one page per file run one file at a time; the rest run once each
// keyed by the function itself, so a rename can't quietly turn the per-file runs off
const EACH = new Map([
  [buildTopicPages, "topicFiles"],
  [buildGuidePages, "guideFiles"],
]);
assert.ok(
  [...EACH.keys()].every((b) => BUILDERS.includes(b)),
  "EACH names builders that aren't in BUILDERS",
);
const runs = BUILDERS.flatMap((b) =>
  EACH.has(b)
    ? ctx[EACH.get(b)].map((f) => ({
        name: `${b.name} ${f}`,
        run: (pages) => b({ ...ctx, [EACH.get(b)]: [f] }, pages),
      }))
    : [{ name: b.name, run: (pages) => b(ctx, pages) }],
);
const pages = [];
const errors = fails(runs, (r) => r.run(pages));

it("runs every page builder", () => {
  assert.deepEqual(errors, []);
});

it("draws every visual, on its own page and embedded", () => {
  assert.deepEqual(
    fails(Object.keys(ctx.visuals), (id) => renderVisual(ctx, id, true) + renderVisual(ctx, id, false)),
    [],
  );
});

it("gives every indexable page a description", () => {
  assert.deepEqual(
    pages.filter((p) => !p.noindex && !(p.description || p.summary)).map((p) => p.url),
    [],
  );
});

it("writes the calculator's current-law CSV, every printed grant back within $0.05", () => {
  const files = ctx.files.filter((f) => f.path.endsWith(".csv"));
  assert.deepEqual(
    files.map((f) => f.path),
    ["/tools/formula-calculator/ssf-calculation-2026-27-current-law.csv"],
  );
  const rows = parse(files[0].text, { columns: true });
  assert.equal(rows.length, 198); // 197 districts and Programs outside districts
  for (const r of rows.filter((r) => r.id !== "outside")) {
    assert.ok(Math.abs(r.grant - r.grant_dept) <= 0.05, `${r.district}: ${r.grant}, printed ${r.grant_dept}`);
    assert.ok(Math.abs(r.gpg - r.gpg_dept) <= 0.05, `${r.district}: ${r.gpg}, printed ${r.gpg_dept}`);
  }
  assert.equal(rows[0].estimate_date, "2026-11-16");
});

describe("build: fields each page hands to the layout", () => {
  // build() needs the real data tables and charts (the calculator and charts read them), so this reuses the smoke
  // test's archive, with topics and a person of our own added. Every assertion is about those added pages.
  // Every assertion is about those added pages.
  const topic = (data, title) => ({
    data: { group: "How much", ...data },
    content: `# ${title}\n\nNote.\n\n## Analysis\n\nBody text.\n`,
  });
  let out;
  const page = (url) => out.pages.find((p) => p.url === url);
  before(() => {
    const real = archive;
    out = build({
      ...real,
      topics: {
        ...real.topics,
        "zz-full.md": topic({ summary: "Full summary.", description: "Full description." }, "ZZ Full"),
        "zz-sum.md": topic({ summary: "Only a summary." }, "ZZ Sum"),
        "zz-none.md": topic({}, "ZZ None"),
        "zz-part.md": topic({ parent: "zz-full", summary: "Part summary." }, "ZZ Part"),
      },
      people: [
        ...real.people,
        {
          id: "zzp",
          name: "Zed Person",
          office: "Senator",
          district: "9",
          party: "D",
          area: "Salem",
          official_page: "",
          role_2025_26: "Member",
          role_2027: "",
          profile: "",
          source: "plain text",
        },
      ],
    });
  });

  it("gives a top-level topic the Home and Topics crumbs", () =>
    assert.deepEqual(page("/topics/zz-full/").crumbs, [
      ["Home", "/"],
      ["Topics", "/topics/"],
    ]));
  it("adds a part page's parent to its crumbs", () =>
    assert.deepEqual(page("/topics/zz-part/").crumbs, [
      ["Home", "/"],
      ["Topics", "/topics/"],
      ["ZZ Full", "/topics/zz-full/"],
    ]));
  it("gives a page that isn't a topic only the Home crumb", () => {
    assert.deepEqual(page("/who-decides/").crumbs, [["Home", "/"]]);
    assert.deepEqual(page("/people/zzp/").crumbs, [["Home", "/"]]);
  });

  it("describes a page by its own description, else its summary, else nothing", () => {
    assert.equal(page("/topics/zz-full/").description, "Full description.");
    assert.equal(page("/topics/zz-sum/").description, "Only a summary.");
    assert.equal(page("/topics/zz-none/").description, "");
  });

  it("hands the layout the search kind and line of a topic, the line being its summary", () => {
    assert.deepEqual(page("/topics/zz-full/").search, { kind: "Topic", line: "Full summary." });
    assert.deepEqual(page("/topics/zz-none/").search, { kind: "Topic", line: "" });
  });
  it("hands a person's page its kind and a line of office, district, party and area", () =>
    assert.deepEqual(page("/people/zzp/").search, { kind: "Person", line: "Senator, District 9 · Democrat · Salem" }));
  it("hands a list page no search entry", () => {
    assert.equal(page("/topics/").search, null);
    assert.equal(page("/who-decides/").search, null);
  });

  it("marks a person with no profile file a stub, and no other page", () => {
    assert.equal(page("/people/zzp/").stub, true);
    assert.equal(page("/topics/zz-full/").stub, false);
    assert.equal(page("/who-decides/").stub, false);
  });
  it("flags a person with no profile a stub in the nav as well", () =>
    assert.equal(out.nav.people.find((p) => p.name === "Zed Person").stub, true));
  it("leaves the topics' text out of the nav", () => {
    assert.ok(out.nav.topics.length > 4);
    assert.ok(out.nav.topics.every((t) => !("text" in t)));
  });

  it("marks the retired pages noindex and the live ones indexable", () => {
    for (const url of ["/decisions/", "/questions/", "/promises/"]) assert.equal(page(url).noindex, true, url);
    assert.equal(page("/topics/zz-full/").noindex, false);
    assert.equal(page("/topics/").noindex, false);
  });

  it("drops empty lines from a card", () => {
    // the person's 2027 role is empty, so the card has just the seat line
    assert.deepEqual(page("/who-decides/").cards["person:zzp"].lines, ["D-District 9, Salem"]);
  });
});
