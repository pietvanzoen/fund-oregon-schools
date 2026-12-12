// The archive as the build reads it: load()'s files, indexed for lookups.
// shortcut: loaded once at import, so every module shares it; #433's PR 4 passes it through build() instead.
import { load } from "./load.js";

const archive = load();

export const { queue, people, positions, options, questions, updates, promises, quotes, profiles, about } = archive;
export const { start, timeline, decisionsText, gitDate, today } = archive;
export const glossaryAll = archive.glossary;
export const topics = archive.topics; // "<file>.md" -> { data, content }
export const guides = archive.guides;
export const tables = archive.data; // analysis/data: "<file>.csv" -> rows
export const manifest = Object.fromEntries(archive.manifest.map((r) => [r.path, r]));
export const news = Object.fromEntries(archive.news.map((r) => [r.id, r]));
export const derived = {};
for (const [f, rows] of Object.entries(archive.derived)) for (const r of rows) derived[`${f.slice(0, -4)}/${r.id}`] = r;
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

export const decisions = Object.fromEntries(archive.decisions.map((r) => [r.id, r]));
export const topicFiles = Object.keys(topics);
export const guideFiles = Object.keys(guides);

// ------------------------------------------------------------- visuals: analysis/visuals/<id>.json (adr/20261125-0411-visuals-as-derived-entities.md)

export const dataRows = {}; // "data/<file>/<id>" -> row, for data files with an id column
for (const [f, rows] of Object.entries(tables))
  for (const r of rows) if (r.id) dataRows[`data/${f.slice(0, -4)}/${r.id}`] = r;
export const visuals = Object.fromEntries(archive.visuals.map((v) => [v.id, v]));
