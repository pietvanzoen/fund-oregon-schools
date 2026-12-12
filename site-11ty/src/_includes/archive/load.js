// File reads and the raw data every module shares (analysis/ and sources/).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parse } from "csv-parse/sync";

export const ROOT = path.resolve(import.meta.dirname, "../../../..");

export const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
export const csv = (p) => parse(read(p), { columns: true, skip_empty_lines: true, relax_column_count: true });
export const jsonl = (p) =>
  read(p)
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l));

// Date of the last commit touching these files, for "Last updated" (CI checks out full history)
export const gitDate = (files) => {
  try {
    return execFileSync("git", ["log", "-1", "--format=%cs", "--", ...files], { cwd: ROOT, encoding: "utf8" }).trim();
  } catch {
    return "";
  }
};

// ------------------------------------------------------------- data

export const queue = csv("sources/_queue.csv");
export const manifest = Object.fromEntries(jsonl("sources/_manifest.jsonl").map((r) => [r.path, r]));
export const news = Object.fromEntries(jsonl("sources/news/index.jsonl").map((r) => [r.id, r]));
export const derived = {};
for (const f of fs.readdirSync(path.join(ROOT, "analysis/derived")).filter((f) => f.endsWith(".csv")))
  for (const r of csv(`analysis/derived/${f}`)) derived[`${f.slice(0, -4)}/${r.id}`] = r;
export const srcInfo = {};
for (const r of queue) srcInfo[r.path.trim()] = { title: r.title, date: r.date, url: r.url };
for (const [p, r] of Object.entries(manifest))
  srcInfo[p] = {
    ...srcInfo[p],
    url: r.final_url || r.url,
    copy: r.stored_at, // a recording kept in a release, not in the repo
    title: srcInfo[p]?.title || r.title,
    date: srcInfo[p]?.date || r.date,
  };

export const people = csv("analysis/people/people.csv");
export const decisions = Object.fromEntries(csv("analysis/decisions.csv").map((r) => [r.id, r]));
export const positions = csv("analysis/positions.csv");
export const options = csv("analysis/options.csv");
export const glossaryAll = csv("analysis/glossary.csv");

export const topicFiles = fs
  .readdirSync(path.join(ROOT, "analysis/topics"))
  .filter((f) => f.endsWith(".md"))
  .sort();

export const guideFiles = fs
  .readdirSync(path.join(ROOT, "analysis/guides"))
  .filter((f) => f.endsWith(".md"))
  .sort();

// ------------------------------------------------------------- visuals: analysis/visuals/<id>.json (adr/20261125-0411-visuals-as-derived-entities.md)

export const dataRows = {}; // "data/<file>/<id>" -> row, for data files with an id column
for (const f of fs.readdirSync(path.join(ROOT, "analysis/data")).filter((f) => f.endsWith(".csv")))
  for (const r of csv(`analysis/data/${f}`)) if (r.id) dataRows[`data/${f.slice(0, -4)}/${r.id}`] = r;
export const visuals = Object.fromEntries(
  fs
    .readdirSync(path.join(ROOT, "analysis/visuals"))
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(read(`analysis/visuals/${f}`)))
    .map((v) => [v.id, v]),
);
