// HTML escaping and the table wrappers (src/assets/html.js), on hand-worked markup.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { escapeHtml, renderScrollTables, renderStackedTable } from "../src/assets/html.js";

describe("escapeHtml", () => {
  it("escapes markup, quotes and the table cell bar", () =>
    assert.equal(escapeHtml(`<a href="x">'&'|`), "&#60;a href=&#34;x&#34;&#62;&#39;&#38;&#39;&#124;"));
  it("turns null into nothing", () => assert.equal(escapeHtml(null), ""));
});

const T =
  "<table><thead><tr><th>Name</th><th>Amount <em>($)</em></th></tr></thead><tbody><tr><td>A</td><td>1</td></tr></tbody></table>";

it("gives each cell of a stacked table its column name", () =>
  assert.equal(
    renderStackedTable(T),
    '<table class="stack" role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader">Name</th><th role="columnheader">Amount <em>($)</em></th></tr></thead>' +
      '<tbody role="rowgroup"><tr role="row"><td role="cell" data-label="Name">A</td><td role="cell" data-label="Amount ($)">1</td></tr></tbody></table>',
  ));

describe("renderScrollTables", () => {
  const names = (html, title = "Page") =>
    [...renderScrollTables(html, title).matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]);
  it("names each table after the headings above it, numbering repeats", () =>
    assert.deepEqual(names(`<h2>Money</h2>${T}<h3>By year {#yr}</h3>${T}${T}`), [
      "Table: Money",
      "Table: Money: By year",
      "Table: Money: By year (2)",
    ]));
  it("falls back to the page title", () => assert.deepEqual(names(T, "A & B"), ["Table: A &#38; B"]));
  it("stacks a table after the marker", () =>
    assert.match(
      renderScrollTables(`<!-- stack -->\n${T}`, "P"),
      /^<section class="scroll"[^>]*><table class="stack"/,
    ));
});
