// Every site file names its pattern on line 1 (.claude/rules/code.md), and a functional core touches no I/O.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const PATTERN = /^\/\/ pattern: (functional core|imperative shell|core \+ shell|mixed \(needs refactoring\): \S)/;
// what a functional core must not use: files, subprocesses, the environment, the page, the clock. shortcut: a text
// match on the file's own text, so it can't tell code from a string (narrow enough that prose and inline <script>
// strings pass) and doesn't follow imports (layout.js imports og-card.js, which reads fonts); upgrade if one slips.
const IO =
  /node:fs|node:child_process|from "fs"|\bfetch\(|Math\.random\(|\bprocess\.(env|argv|exit|cwd)\b|\bdocument\.(getElement|querySelector|addEventListener|body\b|createElement)|\bwindow\.|localStorage|Date\.now\(|new Date\(\)/;

const site = new URL("..", import.meta.url).pathname;
const files = [
  ...readdirSync(join(site, "src"), { recursive: true })
    .filter((f) => f.endsWith(".js"))
    .map((f) => join("src", f)),
  "eleventy.config.js",
  "unused-css.js",
];

test("every site file names its pattern on line 1", () => {
  const missing = files.filter((f) => !PATTERN.test(readFileSync(join(site, f), "utf8")));
  assert.deepEqual(missing, []);
});

test("a functional core uses no I/O", () => {
  const leaks = files.filter((f) => {
    const text = readFileSync(join(site, f), "utf8");
    return text.startsWith("// pattern: functional core") && IO.test(text);
  });
  assert.deepEqual(leaks, []);
});
