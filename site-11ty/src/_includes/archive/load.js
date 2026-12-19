// pattern: imperative shell
// The build's shell: the only module that reads files, runs git or reads the clock
// (adr/20261212-2130-site-build-functional-core.md). Everything else works on what load() returns.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import matter from "@11ty/gray-matter";
import { parse } from "csv-parse/sync";
import { findNewestDate, parseGitLog } from "./data.js";
import { toLocalDate } from "./format.js";

const ROOT = path.resolve(import.meta.dirname, "../../../..");

function read(p) {
  return fs.readFileSync(path.join(ROOT, p), "utf8");
}
function readCsv(p) {
  return parse(read(p), { columns: true, skip_empty_lines: true, relax_column_count: true });
}
function readJsonl(p) {
  return read(p)
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line));
}
function readFileNames(dir, ext) {
  return fs
    .readdirSync(path.join(ROOT, dir))
    .filter((f) => f.endsWith(ext))
    .sort();
}
// file name -> parsed file, for every file in a folder
function readEach(dir, ext, parse) {
  return Object.fromEntries(readFileNames(dir, ext).map((f) => [f, parse(`${dir}/${f}`)]));
}

// One git call for every file's date (CI checks out full history). --no-renames lists both sides of a move, as a
// path-limited git log matches.
// shortcut: merge commits list no files, so on a branch with merges (a PR's merge ref) a date can differ from
// `git log -1 -- <file>`; main's history is linear, so the deployed site matches. Revisit if main gets merge commits.
function readGitLog() {
  try {
    return execFileSync(
      "git",
      ["-c", "core.quotePath=false", "log", "--no-renames", "--name-only", "--format=%x01%cs"],
      { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 30 },
    );
  } catch {
    return ""; // shortcut: no git (a source tarball) means no "Last updated" dates; fail here if dates become required
  }
}

export function load() {
  const people = readCsv("analysis/people/people.csv");
  const log = parseGitLog(readGitLog());
  return {
    queue: readCsv("sources/_queue.csv"),
    manifest: readJsonl("sources/_manifest.jsonl"),
    news: readJsonl("sources/news/index.jsonl"),
    derived: readEach("analysis/derived", ".csv", readCsv), // "<file>.csv" -> rows
    data: readEach("analysis/data", ".csv", readCsv),
    visuals: Object.values(readEach("analysis/visuals", ".json", (p) => JSON.parse(read(p)))),
    people,
    positions: readCsv("analysis/positions.csv"),
    proposals: readCsv("analysis/proposals.csv"),
    mechanisms: readCsv("analysis/mechanisms.csv"),
    glossary: readCsv("analysis/glossary.csv"),
    updates: readCsv("analysis/updates.csv"),
    quotes: readJsonl("analysis/people/quotes_all.jsonl"),
    topics: readEach("analysis/topics", ".md", (p) => matter(read(p))), // "<file>.md" -> { data, content }
    guides: readEach("analysis/guides", ".md", (p) => matter(read(p))),
    // A person's profile, for those who have one
    profiles: Object.fromEntries(
      people
        .filter((r) => fs.existsSync(path.join(ROOT, `analysis/people/${r.id}.md`)))
        .map((r) => [r.id, matter(read(`analysis/people/${r.id}.md`))]),
    ),
    about: matter(read("website/about.md")),
    start: read("analysis/START.md"),
    timeline: read("analysis/timeline.md"),
    // Date of the last commit touching any of these files or folders, for "Last updated"
    gitDate: (files) => findNewestDate(log, files),
    today: toLocalDate(new Date()),
  };
}
