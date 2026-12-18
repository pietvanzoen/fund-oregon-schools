// Every site file names its pattern on line 1 (.claude/rules/code.md), and a functional core touches no I/O.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { test } from "node:test";

const PATTERN = /^\/\/ pattern: (functional core|imperative shell|core \+ shell|mixed \(needs refactoring\): \S)/;
// what a functional core must not use: files, subprocesses, the environment, the page, the clock. shortcut: a text
// match on the file's own text, so it can't tell code from a string (narrow enough that prose and inline <script>
// strings pass); upgrade if one slips. The import test below covers what a core reaches through other site files
// (static `from "./…"` imports only: no core uses a bare `import "./x.js"` or `import()`).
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

test("a functional core imports only functional core site files", () => {
  const label = (f) => readFileSync(join(site, f), "utf8").split("\n", 1)[0];
  const bad = files.flatMap((f) => {
    if (!label(f).startsWith("// pattern: functional core")) return [];
    const text = readFileSync(join(site, f), "utf8");
    return [...text.matchAll(/\bfrom "(\.{1,2}\/[^"]+)"/g)]
      .map(([, spec]) => normalize(join(dirname(f), spec)))
      .filter((dep) => !label(dep).startsWith("// pattern: functional core"))
      .map((dep) => `${f} -> ${dep}`);
  });
  assert.deepEqual(bad, []);
});

// Biome's naming rule (biome.jsonc) checks module-level function declarations only; an arrow function in a const
// would slip past it, so module-level functions are declarations (.claude/rules/code.md, "Names")
test("module-level functions are declarations, not arrow functions", () => {
  // shortcut: a line match, so an arrow whose parameters hold parentheses (a default like `(a = f())`) slips past
  const ARROW = /^(?:export )?(?:const|let|var) ([\w$]+) =\s*(?:async )?(?:function\b|\([^)]*\)\s*=>|[\w$]+ =>)/gm;
  const arrows = files.flatMap((f) =>
    [...readFileSync(join(site, f), "utf8").matchAll(ARROW)]
      .map(([, name]) => name)
      .filter((name) => !["$", "h"].includes(name)) // the DOM-lookup and hyperscript shorthands
      .map((name) => `${f}: ${name}`),
  );
  assert.deepEqual(arrows, []);
});
