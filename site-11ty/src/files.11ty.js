// pattern: functional core
// One output file per entry in archive.files: the files the build writes that aren't pages (the calculator's CSV, the timeline's /timeline.ics and /meetings.ics)
export const data = {
  pagination: { data: "archive.files", size: 1, alias: "file" },
  permalink: (d) => d.file.path,
};

export function render({ file }) {
  return file.text;
}
