// timeline.md's rows and the calendar feed (src/_includes/archive/timeline.js)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseTimelineRows, toIcsCalendar } from "../src/_includes/archive/timeline.js";

const TEXT = [
  "| Date | Type | Event | Source |",
  "|---|---|---|---|",
  "| 2026-08 | Key dates | A month | [SRC:a.pdf] |",
  "| 2027-01-19 | Key dates | Session begins | [SRC:b.html] |",
  "| 2027-01-21 | Public meeting | Senate Committee on Education meets, 8 a.m.: [SB 1](https://x/SB1); Media (minor: no K-12 funding item on the agenda) | [SRC:c.pdf] |",
  "| 2027-12-30 to 01-02 | Key dates | Committee days, rates; [a](https://x) | [SRC:d.pdf] |",
].join("\n");

describe("parseTimelineRows", () => {
  it("reads date, end, event and source, and splits off a minor row's reason", () => {
    const rows = parseTimelineRows(TEXT);
    assert.deepEqual(
      rows.map((r) => [r.date, r.end, r.reason]),
      [
        ["2026-08", undefined, undefined],
        ["2027-01-19", undefined, undefined],
        ["2027-01-21", undefined, "no K-12 funding item on the agenda"],
        ["2027-12-30", "01-02", undefined],
      ],
    );
    assert.equal(rows[2].event, "Senate Committee on Education meets, 8 a.m.: [SB 1](https://x/SB1); Media");
    assert.equal(rows[1].source, "[SRC:b.html]");
    assert.deepEqual(
      rows.map((r) => r.type),
      ["Key dates", "Key dates", "Public meeting", "Key dates"],
    );
  });
});

describe("toIcsCalendar", () => {
  const ics = toIcsCalendar(parseTimelineRows(TEXT), "2027-01-20");
  it("lists key rows from today on: not past rows, minor rows or month-only dates", () => {
    assert.equal(ics.match(/BEGIN:VEVENT/g).length, 1);
    assert.ok(!ics.includes("Session begins") && !ics.includes("Media") && !ics.includes("A month"));
  });
  it("makes a range across the new year an all-day event ending the day after its last day, text escaped", () => {
    assert.match(ics, /DTSTART;VALUE=DATE:20271230\r\nDTEND;VALUE=DATE:20280103\r\n/);
    assert.match(ics, /SUMMARY:Committee days\\, rates\\; a\r\n/);
    assert.match(ics, /^BEGIN:VCALENDAR\r\nVERSION:2.0\r\n/);
    assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  });
  it("names each event's type as its category, and the calendar by the name given", () => {
    assert.match(ics, /SUMMARY:Committee days\\, rates\\; a\r\nCATEGORIES:Key dates\r\n/);
    assert.match(ics, /X-WR-CALNAME:Oregon Ed Trail: K-12 funding dates\r\n/);
    const named = toIcsCalendar([], "2027-01-01", "committee meetings on K-12 funding");
    assert.match(named, /X-WR-CALNAME:Oregon Ed Trail: committee meetings on K-12 funding\r\n/);
  });
  it("folds lines longer than 75 octets", () => {
    const long = toIcsCalendar(
      parseTimelineRows(`| 2027-02-01 | Money | ${"Ways and Means ".repeat(10)} | x |`),
      "2027-01-01",
    );
    const lines = long.split("\r\n");
    assert.ok(lines.every((l) => new TextEncoder().encode(l).length <= 75));
    assert.ok(lines.some((l) => l.startsWith(" ")));
  });
});

describe("toIcsCalendar ids", () => {
  it("keeps an event's id when its text changes, and tells rows with different citations apart", () => {
    const uid = (row) => toIcsCalendar(parseTimelineRows(row), "2027-01-01").match(/UID:(.+)/)[1];
    assert.equal(
      uid("| 2027-02-01 | Money | Old text | [SRC:a.pdf] |"),
      uid("| 2027-02-01 | Key dates | New text | [SRC:a.pdf] |"),
    );
    assert.notEqual(uid("| 2027-02-01 | Money | X | [SRC:a.pdf] |"), uid("| 2027-02-01 | Money | X | [SRC:b.pdf] |"));
  });
});
