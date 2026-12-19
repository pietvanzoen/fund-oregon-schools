// pattern: functional core
// analysis/timeline.md's rows, key or minor and typed, and the calendar feeds of key upcoming rows
// (adr/20261218-1246-olis-calendar-action.md, adr/20261219-0110-timeline-event-types.md).

import { SITE } from "../site.js";
import { toPlainText } from "./format.js";

const ROW = /^\| (\d{4}-\d{2}(?:-\d{2})?)(?: to (\d{2}-\d{2}))? \| ([A-Za-z ]+) \| (.+?) \| (.*) \|$/;
const MINOR = / \(minor: ([^()]+)\)$/;

/** Each dated row: { line, date, end, type, event, reason, source }; reason is set only on a minor row. */
export function parseTimelineRows(text) {
  return text
    .split("\n")
    .map((line) => line.match(ROW))
    .filter(Boolean)
    .map(([line, date, end, type, event, source]) => {
      const minor = event.match(MINOR);
      return { line, date, end, type, event: minor ? event.slice(0, minor.index) : event, reason: minor?.[1], source };
    });
}

// "Subscribe" buttons for a feed, as on the Save Maplewood hub: Google takes the webcal address as a calendar id,
// webcal: hands off to Apple Calendar or Outlook
function renderFeedButtons(file) {
  const webcal = `webcal://${SITE.replace(/^https:\/\//, "")}/${file}`;
  return (
    `<p class="cta"><a class="cta-1" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}">Google Calendar</a>` +
    `<a class="cta-2" href="${webcal}">Apple Calendar or Outlook</a></p>`
  );
}

/** The two feeds a reader can subscribe to: every key date ahead, or the committee meetings among them. */
export function renderFeedBox() {
  return (
    `<details class="tl-feed"><summary>Subscribe to these dates</summary>` +
    "<p><strong>Key dates:</strong> every key date ahead. Minor meetings are left out.</p>" +
    renderFeedButtons("timeline.ics") +
    "<p><strong>Committee meetings only:</strong> meetings of the education and budget committees, listed as soon as they're scheduled. Once the agenda is posted, a meeting with no K-12 funding item drops out.</p>" +
    renderFeedButtons("meetings.ics") +
    `<p class="tl-feed-note">New and changed dates show up on their own; Google Calendar can take up to a day. Or add an address in your calendar app:<br><code>${SITE}/timeline.ics</code><br><code>${SITE}/meetings.ics</code></p></details>`
  );
}

/** A row's type as a small label, styled per type (site.css .tl-type). */
export function renderTypeLabel(type) {
  return `<span class="tl-type tl-${type.toLowerCase().replace(/ /g, "-")}">${type}</span>`;
}

// RFC 5545 text: escape \ ; , and newlines, fold lines at 75 octets
function escapeIcsText(text) {
  return text.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
}
const ENCODER = new TextEncoder();
function formatIcsLine(line) {
  const out = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const size = ENCODER.encode(ch).length;
    if (bytes + size > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += size;
  }
  return [...out, cur].join("\r\n ");
}
// FNV-1a: a short, stable id from a row's citations
function computeFnvHash(text) {
  let hash = 0x811c9dc5;
  for (const c of text) hash = Math.imul(hash ^ c.codePointAt(0), 0x01000193) >>> 0;
  return hash.toString(16);
}
function formatIcsDate(date) {
  return date.toISOString().slice(0, 10).replace(/-/g, "");
}
function computeDayAfter(iso) {
  return new Date(Date.UTC(...iso.split("-").map((n, i) => Number(n) - (i === 1 ? 1 : 0))) + 864e5);
}

/** The calendar feed: one all-day event per key row dated today or later (a month-only date has no day: left out).
 * shortcut: all-day events, with the meeting time in the title; add DTSTART times with a VTIMEZONE if people ask. */
export function toIcsCalendar(rows, today, name = "K-12 funding dates") {
  const uids = new Set();
  const events = rows
    .filter((r) => !r.reason && r.date.length === 10 && r.date >= today)
    .map((r) => {
      // from the date and the citations, so a corrected event keeps its id and calendar apps update it
      let uid = `${r.date}-${computeFnvHash(r.source)}`;
      while (uids.has(uid)) uid += "-2";
      uids.add(uid);
      const [y, m] = r.date.split("-").map(Number);
      const [em, ed] = r.end?.split("-").map(Number) ?? [];
      const last = r.end
        ? `${em < m ? y + 1 : y}-${String(em).padStart(2, "0")}-${String(ed).padStart(2, "0")}`
        : r.date;
      const summary = toPlainText(r.event);
      return [
        "BEGIN:VEVENT",
        `UID:${uid}@oregonedtrail.org`,
        `DTSTAMP:${today.replace(/-/g, "")}T000000Z`,
        `DTSTART;VALUE=DATE:${r.date.replace(/-/g, "")}`,
        `DTEND;VALUE=DATE:${formatIcsDate(computeDayAfter(last))}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        `CATEGORIES:${escapeIcsText(r.type)}`,
        `URL:${SITE}/timeline/`,
        "END:VEVENT",
      ];
    });
  return `${[
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Oregon Ed Trail//Timeline//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:Oregon Ed Trail: ${name}`,
    ...events.flat(),
    "END:VCALENDAR",
  ]
    .map(formatIcsLine)
    .join("\r\n")}\r\n`;
}
