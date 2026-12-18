// The list filters' functional core (#487): the match rule and the count sentence
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countText, matches } from "../src/assets/list-core.js";

describe("matches", () => {
  it("matches everything with no query", () => assert.equal(matches("Anything", "  "), true));
  it("ignores case and the query's surrounding spaces", () =>
    assert.equal(matches("State School Fund", " school "), true));
  it("misses text without the query", () => assert.equal(matches("State School Fund", "qem"), false));
});

describe("countText", () => {
  it("says nothing when nothing is filtered", () => assert.equal(countText(5, 5, false), ""));
  it("counts what shows", () => assert.equal(countText(2, 30, true), "2 of 30 shown"));
});
