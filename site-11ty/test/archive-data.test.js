// buildIndex (data.js) and buildRegistry (entities.js): the loaded archive indexed for lookups, and its entities, on tiny fixtures.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildIndex, findNewestDate, parseGitLog } from "../src/_includes/archive/data.js";
import { buildRegistry, sortTopics } from "../src/_includes/archive/entities.js";

const archive = {
  queue: [
    { path: "a/x.pdf ", title: "Queue title", date: "2026-01-01", url: "https://q/x" },
    { path: "b/y.pdf", title: "Y queue", date: "", url: "https://q/y" },
  ],
  manifest: [
    { path: "a/x.pdf", url: "https://m/x", final_url: "https://m/final", title: "Manifest title", date: "2020-01-01" },
    { path: "b/y.pdf", url: "https://m/y", final_url: "", title: "", date: "2026-02-02", stored_at: "https://rel/y" },
  ],
  news: [{ id: "n1", outlet: "O" }],
  derived: { "ssf.csv": [{ id: "r1", label: "L" }] },
  data: { "t.csv": [{ id: "1", v: "a" }, { v: "no id" }] },
  visuals: [{ id: "v", title: "V" }],
  glossary: [],
  topics: { "a.md": {} },
  guides: { "g.md": {} },
};

describe("buildIndex", () => {
  const d = buildIndex(archive);
  it("takes the manifest's final_url over the queue URL, the queue's title and date over the manifest's", () =>
    assert.deepEqual(d.srcInfo["a/x.pdf"], {
      title: "Queue title",
      date: "2026-01-01",
      url: "https://m/final",
      copy: undefined,
    }));
  it("falls back to the manifest for what the queue leaves empty, and keeps a stored copy", () =>
    assert.deepEqual(d.srcInfo["b/y.pdf"], {
      title: "Y queue",
      date: "2026-02-02",
      url: "https://m/y",
      copy: "https://rel/y",
    }));
  it("keys derived rows <file>/<id>", () => assert.deepEqual(d.derived, { "ssf/r1": { id: "r1", label: "L" } }));
  it("keys data rows data/<file>/<id>, skipping a row with no id", () =>
    assert.deepEqual(Object.keys(d.dataRows), ["data/t/1"]));
  it("keys the other lists by id or path", () => {
    assert.deepEqual(Object.keys(d.news), ["n1"]);
    assert.deepEqual(Object.keys(d.visuals), ["v"]);
    assert.deepEqual(Object.keys(d.manifest), ["a/x.pdf", "b/y.pdf"]);
    assert.deepEqual([d.topicFiles, d.guideFiles], [["a.md"], ["g.md"]]);
  });
});

describe("buildRegistry", () => {
  const topic = (group, title) => ({ data: { group }, content: `# ${title}\n\nBody.\n` });
  const base = {
    people: [{ id: "jo", name: "Jo Doe", office: "Senate", role_2027: "Chair" }],
    topics: {
      "a.md": topic("How much", "The Aardvark"),
      "b.md": topic("How much", "Middle"),
      "c.md": topic("How it's shared", "Alpha"), // first by title, but its group comes second
    },
    guides: { "g.md": { data: {}, content: "# Guide\n" } },
    glossaryAll: [
      { term: "ADM", kind: "acronym", full_name: "Average daily membership", tooltip: "t", definition: "d" },
    ],
    visuals: { v: { id: "v", kind: "bars", title: "V", description: "dv" } },
    topicFiles: ["a.md", "b.md", "c.md"],
    guideFiles: ["g.md"],
  };
  const r = buildRegistry(base);
  it("orders topics by group, then title without a leading The", () =>
    assert.deepEqual(r.topicOrder, ["topic:a", "topic:b", "topic:c"]));
  it("keeps entity keys in the order people, topics, guides, terms, visuals", () =>
    assert.deepEqual(Object.keys(r.entities), [
      "person:jo",
      "topic:a",
      "topic:b",
      "topic:c",
      "guide:g",
      "term:ADM",
      "visual:v",
    ]));
  it("maps analysis paths to entity ids", () =>
    assert.deepEqual(r.FILE_ENTITY, {
      "people/jo.md": "person:jo",
      "topics/a.md": "topic:a",
      "topics/b.md": "topic:b",
      "topics/c.md": "topic:c",
      "guides/g.md": "guide:g",
    }));
  it("matches an acronym in its own case or as its full name in any case", () => {
    const res = r.termRes[0][1];
    const hits = (t) => res.some((re) => re.test(t));
    assert.deepEqual(
      [hits("the ADM rose"), hits("Average Daily Membership"), hits("the adm rose")],
      [true, true, false],
    );
  });
  it("lists overview pages by order then title, each followed by its parts by title", () => {
    const fm = (group, extra) => (title) => ({ data: { group, ...extra }, content: `# ${title}\n` });
    const topics = {
      "z.md": fm("How much", { order: 1 })("Zulu"),
      "p2.md": fm("How much", { parent: "z" })("Part B"),
      "p1.md": fm("How much", { parent: "z" })("Part A"),
      "a.md": fm("How much", {})("Alpha"), // no order: after the ordered ones
      "y.md": fm("How much", { order: 2 })("Yankee"),
    };
    const r2 = buildRegistry({ ...base, topics, topicFiles: Object.keys(topics) });
    assert.deepEqual(r2.topicOrder, ["topic:z", "topic:p1", "topic:p2", "topic:y", "topic:a"]);
    assert.equal(r2.entities["topic:p1"].parent, "topic:z");
  });
  it("throws on a part whose parent is missing, is itself a part or sits in another group", () => {
    const fm = (group, parent) => ({ data: { group, parent }, content: "# T\n" });
    const run = (topics) => () => buildRegistry({ ...base, topics, topicFiles: Object.keys(topics) });
    assert.throws(run({ "x.md": fm("How much", "nope") }), /topics\/x\.md: parent nope isn't a topic/);
    assert.throws(
      run({ "o.md": fm("How much"), "p.md": fm("How much", "o"), "x.md": fm("How much", "p") }),
      /topics\/x\.md: parent p is itself a part page/,
    );
    const ord = (order, parent) => ({ data: { group: "How much", order, parent }, content: "# T\n" });
    assert.throws(run({ "x.md": ord(0) }), /topics\/x\.md: order 0 isn't a whole number from 1/);
    assert.throws(run({ "x.md": ord("1.5") }), /order 1\.5 isn't a whole number from 1/);
    assert.throws(run({ "o.md": ord(1), "x.md": ord(2, "o") }), /topics\/x\.md: a part page has no `order`/);
    assert.throws(
      run({ "o.md": fm("How much"), "x.md": fm("What it buys", "o") }),
      /topics\/x\.md: group What it buys isn't its parent's \(How much\)/,
    );
  });
  it("throws on a topic whose group isn't one of the three questions", () =>
    assert.throws(
      () => buildRegistry({ ...base, topics: { "x.md": topic("Elsewhere", "X") }, topicFiles: ["x.md"] }),
      /topics\/x\.md: front matter needs `group:` set to one of: How much; How it's shared; What it buys/,
    ));
});

// two commits, newest first, as `git log --name-only --format=%x01%cs` prints them
const LOG = "\x012026-12-17\n\na.md\nb/c.md\n\n\x012026-12-10\n\na.md\nd/e.md\n";

describe("git log", () => {
  it("keeps each file's newest commit", () => {
    assert.deepEqual(
      [...parseGitLog(LOG)],
      [
        ["a.md", [1, "2026-12-17"]],
        ["b/c.md", [1, "2026-12-17"]],
        ["d/e.md", [2, "2026-12-10"]],
      ],
    );
  });
  it("is empty when git printed nothing", () => assert.equal(parseGitLog("").size, 0));
  it("dates a set of files and folders by the newest commit touching any of them", () => {
    const log = parseGitLog(LOG);
    assert.equal(findNewestDate(log, ["d"]), "2026-12-10");
    assert.equal(findNewestDate(log, ["d", "b"]), "2026-12-17");
    assert.equal(findNewestDate(log, ["d/e.md"]), "2026-12-10");
    // a folder matches by its path, not a prefix of a name
    assert.equal(findNewestDate(log, ["d/e"]), "");
    assert.equal(findNewestDate(log, []), "");
  });
});

// Two rows with one id would put whichever came last on a chart (#488)
describe("duplicate ids", () => {
  const dup = (over) => () => buildIndex({ ...archive, ...over });
  it("throws on two data rows with one id, naming the file", () =>
    assert.throws(
      dup({ data: { "t.csv": [{ id: "1" }, { id: "1" }] } }),
      /analysis\/data\/t\.csv: two rows with id 1/,
    ));
  it("throws on two derived rows with one id", () =>
    assert.throws(
      dup({ derived: { "ssf.csv": [{ id: "r1" }, { id: "r1" }] } }),
      /analysis\/derived\/ssf\.csv: two rows with id r1/,
    ));
  it("throws on two news records with one id", () =>
    assert.throws(dup({ news: [{ id: "n1" }, { id: "n1" }] }), /sources\/news\/index\.jsonl: two rows with id n1/));
  it("takes an id that names an Object method like any other", () =>
    assert.equal(
      buildIndex({ ...archive, data: { "t.csv": [{ id: "constructor" }] } }).dataRows["data/t/constructor"].id,
      "constructor",
    ));
  it("throws on two visuals with one id", () =>
    assert.throws(dup({ visuals: [{ id: "v" }, { id: "v" }] }), /analysis\/visuals: two files with id v/));
});

describe("sortTopics", () => {
  // "How much": B (order 1), A (no order), then C (order 2) with its part P; "How it's shared": D
  const e = (title, group, order = "", parent = "") => ({ title, group, order, parent });
  const entities = {
    "topic:a": e("A", "How much"),
    "topic:b": e("The B", "How much", 1),
    "topic:c": e("C", "How much", 2),
    "topic:p": e("P", "How much", "", "topic:c"),
    "topic:d": e("D", "How it's shared"),
  };
  it("lists by group, then order, then title, with each part after its parent", () => {
    assert.deepEqual(sortTopics(entities, ["a.md", "b.md", "c.md", "p.md", "d.md"]), [
      "topic:b",
      "topic:c",
      "topic:p",
      "topic:a",
      "topic:d",
    ]);
  });
});
