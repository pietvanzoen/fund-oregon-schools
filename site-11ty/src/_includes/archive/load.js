// The build's shell: the only module that reads files, runs git or reads the clock
// (adr/20261212-2130-site-build-functional-core.md). Everything else works on what load() returns.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import matter from "@11ty/gray-matter";
import { parse } from "csv-parse/sync";

const ROOT = path.resolve(import.meta.dirname, "../../../..");

const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const csv = (p) => parse(read(p), { columns: true, skip_empty_lines: true, relax_column_count: true });
const jsonl = (p) =>
  read(p)
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l));
const list = (dir, ext) =>
  fs
    .readdirSync(path.join(ROOT, dir))
    .filter((f) => f.endsWith(ext))
    .sort();
// file name -> parsed file, for every file in a folder
const each = (dir, ext, parse) => Object.fromEntries(list(dir, ext).map((f) => [f, parse(`${dir}/${f}`)]));

// Every path git log names, with the position of the newest commit that touches it and that commit's date, from one
// git call (CI checks out full history). --no-renames lists both sides of a move, as a path-limited git log matches.
// shortcut: merge commits list no files, so on a branch with merges (a PR's merge ref) a date can differ from
// `git log -1 -- <file>`; main's history is linear, so the deployed site matches. Revisit if main gets merge commits.
function gitLog() {
  const seen = new Map();
  let out = "";
  try {
    out = execFileSync(
      "git",
      ["-c", "core.quotePath=false", "log", "--no-renames", "--name-only", "--format=%x01%cs"],
      {
        cwd: ROOT,
        encoding: "utf8",
        maxBuffer: 1 << 30,
      },
    );
  } catch {
    return seen;
  }
  out.split("\x01").forEach((commit, i) => {
    const [date, ...files] = commit.split("\n");
    for (const f of files) if (f && !seen.has(f)) seen.set(f, [i, date]);
  });
  return seen;
}

export function load() {
  const people = csv("analysis/people/people.csv");
  const log = gitLog();
  return {
    queue: csv("sources/_queue.csv"),
    manifest: jsonl("sources/_manifest.jsonl"),
    news: jsonl("sources/news/index.jsonl"),
    derived: each("analysis/derived", ".csv", csv), // "<file>.csv" -> rows
    data: each("analysis/data", ".csv", csv),
    visuals: Object.values(each("analysis/visuals", ".json", (p) => JSON.parse(read(p)))),
    people,
    decisions: csv("analysis/decisions.csv"),
    positions: csv("analysis/positions.csv"),
    options: csv("analysis/options.csv"),
    glossary: csv("analysis/glossary.csv"),
    questions: csv("analysis/questions.csv"),
    updates: csv("analysis/updates.csv"),
    promises: csv("analysis/promises.csv"),
    quotes: jsonl("analysis/people/quotes_all.jsonl"),
    topics: each("analysis/topics", ".md", (p) => matter(read(p))), // "<file>.md" -> { data, content }
    guides: each("analysis/guides", ".md", (p) => matter(read(p))),
    // A person's profile, for those who have one
    profiles: Object.fromEntries(
      people
        .filter((r) => fs.existsSync(path.join(ROOT, `analysis/people/${r.id}.md`)))
        .map((r) => [r.id, matter(read(`analysis/people/${r.id}.md`))]),
    ),
    about: matter(read("website/about.md")),
    start: read("analysis/START.md"),
    timeline: read("analysis/timeline.md"),
    decisionsText: read("analysis/decisions.md"),
    // Date of the last commit touching any of these files or folders, for "Last updated"
    gitDate: (files) => {
      let best = null;
      for (const f of files)
        for (const [p, hit] of log) if ((p === f || p.startsWith(`${f}/`)) && (!best || hit[0] < best[0])) best = hit;
      return best ? best[1] : "";
    },
    today: new Date().toISOString().slice(0, 10),
  };
}
