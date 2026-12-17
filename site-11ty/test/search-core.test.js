// The search page's functional core (#486): which filter applies and the status sentence
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { knownKind, statusText } from "../src/assets/search-core.js";

describe("knownKind", () => {
  const kinds = ["", "Guide", "Topic"];
  it("keeps a kind that has a filter", () => assert.equal(knownKind("Topic", kinds), "Topic"));
  it("drops an unknown kind, so the search runs over all kinds", () => assert.equal(knownKind("Foo", kinds), ""));
  it("keeps all kinds (the All pill)", () => assert.equal(knownKind("", kinds), ""));
  it("treats a missing kind as all", () => assert.equal(knownKind(null, kinds), ""));
});

describe("statusText", () => {
  it("counts one result", () => assert.equal(statusText(1, "esf", ""), '1 result for "esf"'));
  it("counts several", () => assert.equal(statusText(3, "esf", ""), '3 results for "esf"'));
  it("counts none", () => assert.equal(statusText(0, "esf", ""), '0 results for "esf"'));
  it("names the filter in lower case", () =>
    assert.equal(statusText(2, "qem", "Topics"), '2 results for "qem" in topics'));
});
