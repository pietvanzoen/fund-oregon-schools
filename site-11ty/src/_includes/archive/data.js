// pattern: functional core
// The archive as the build reads it: load()'s files, indexed for lookups. Pure; build() calls it with load()'s result.

// One id per row: two rows with one id would silently keep the last, which can put the wrong figure on a chart
const byId = (rows, file, what = "rows") => {
  const out = {};
  for (const r of rows) {
    if (Object.hasOwn(out, r.id)) throw new Error(`${file}: two ${what} with id ${r.id}`);
    out[r.id] = r;
  }
  return out;
};

export function index(archive) {
  const { queue, topics, guides } = archive;
  const manifest = Object.fromEntries(archive.manifest.map((r) => [r.path, r]));
  const derived = {};
  for (const [f, rows] of Object.entries(archive.derived))
    for (const [id, r] of Object.entries(byId(rows, `analysis/derived/${f}`))) derived[`${f.slice(0, -4)}/${id}`] = r;
  const srcInfo = {};
  for (const r of queue) srcInfo[r.path.trim()] = { title: r.title, date: r.date, url: r.url };
  for (const [p, r] of Object.entries(manifest))
    srcInfo[p] = {
      ...srcInfo[p],
      url: r.final_url || r.url,
      copy: r.stored_at, // a recording kept in a release, not in the repo
      title: srcInfo[p]?.title || r.title,
      date: srcInfo[p]?.date || r.date,
    };
  const tables = archive.data; // analysis/data: "<file>.csv" -> rows
  const dataRows = {}; // "data/<file>/<id>" -> row, for data files with an id column
  for (const [f, rows] of Object.entries(tables))
    for (const [id, r] of Object.entries(
      byId(
        rows.filter((r) => r.id),
        `analysis/data/${f}`,
      ),
    ))
      dataRows[`data/${f.slice(0, -4)}/${id}`] = r;
  return {
    ...archive,
    glossaryAll: archive.glossary,
    tables,
    manifest,
    news: byId(archive.news, "sources/news/index.jsonl"),
    derived,
    srcInfo,
    topicFiles: Object.keys(topics), // "<file>.md" -> { data, content }
    guideFiles: Object.keys(guides),
    dataRows,
    visuals: byId(archive.visuals, "analysis/visuals", "files"), // analysis/visuals/<id>.json (adr/20261125-0411-visuals-as-derived-entities.md)
  };
}
