// pattern: functional core
// Text and number formatters: AP dates, slugs, clipping, dollars.

// A citation tag, [SRC:...] and the like. Global: use it with replace, match or matchAll, which reset it
export const TAG_RE = /\[(?:SRC|VID|NEWS|PPSARCH|DER):[^\]]+\]/g;
// Text to match literally inside a RegExp
export const reEscape = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const plain = (s) =>
  s
    .replace(TAG_RE, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_]/g, "")
    .replace(/\s+/g, " ")
    .replace(/ ([.,;)])/g, "$1")
    .trim();

export const AP_MONTH = [
  "Jan.",
  "Feb.",
  "March",
  "April",
  "May",
  "June",
  "July",
  "Aug.",
  "Sept.",
  "Oct.",
  "Nov.",
  "Dec.",
];
// AP style dates (STYLE.md); a month alone is spelled out ("August 2026")
const MONTH = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
// `end` is the last day ("04") or, for a range that may cross months, its month and day ("09-02"); an end month
// before the start month is in the next year
export const apDate = (iso, end) => {
  const [y, m, d] = iso.split("-").map(Number);
  const [em, ed] = end?.includes("-") ? end.split("-").map(Number) : [m, Number(end)];
  if (!end) return `${AP_MONTH[m - 1]} ${d}, ${y}`;
  if (em < m) return `${AP_MONTH[m - 1]} ${d}, ${y}-${AP_MONTH[em - 1]} ${ed}, ${y + 1}`;
  return `${AP_MONTH[m - 1]} ${d}-${em === m ? "" : `${AP_MONTH[em - 1]} `}${ed}, ${y}`;
};
export const apMonth = (iso) => {
  const [y, m] = iso.split("-").map(Number);
  return `${MONTH[m - 1]} ${y}`;
};
// Python-Markdown's toc slugify: drop tags and punctuation, spaces to hyphens
export const slug = (h) =>
  h
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c))
    .replace(/&\w+;/g, "")
    .normalize("NFKD")
    .replace(/[^\p{ASCII}]/gu, "")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, "-");
export const clip = (s, n = 220) => (s.length <= n ? s : `${s.slice(0, n).replace(/\s+\S*$/, "")}…`);

export const termSlug = (t) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const thousands = (s) => s.replace(/^(-?\d+)/, (i) => i.replace(/\B(?=(\d{3})+(?!\d))/g, ","));
// A negative figure takes a minus sign before the $ (−$2.5 million), as figure() writes it
const minus = (s) => s.replace(/^(\$?)-/, "\u2212$1");
// The one money formatter. Styles: "exact", the row's own figure ($1,234.5 million; unit "$" is whole dollars);
// "bar", whole dollars of $1 million or more as millions ($184.9 million), for a bar, a point or a label;
// "step", the same with no decimal, for a gridline step ($50 million); and for a sankey's $M amounts, "node"
// ($9.9 billion from $1 billion, else millions to one decimal at most) and "table" (millions to one decimal, as the
// budget tables print them)
export function formatAmount(value, unit, style = "exact") {
  const n = Number(value);
  if (style === "node")
    return n >= 999.95 ? `$${(n / 1000).toFixed(1)} billion` : `$${thousands(String(Number(n.toFixed(1))))} million`;
  if (style === "table") return `$${thousands(n.toFixed(1))} million`;
  if ((style === "bar" || style === "step") && unit === "$" && Math.abs(n) >= 1e6)
    return minus(`$${thousands((n / 1e6).toFixed(style === "step" ? 0 : 1))} million`);
  if (unit === "%") return minus(`${value}%`);
  return minus(`$${thousands(String(value))}${{ $M: " million", $B: " billion", $: "" }[unit] ?? ` ${unit}`}`);
}
export const money = (r) => formatAmount(r.value, r.unit);
// A row's value with thousands separators and the row's own decimals, for tables that name the unit once
export const plainNum = (value) => {
  const d = (String(value).split(".")[1] || "").length;
  return Number(value).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
};
// A chart's value axis from 0: a step of 1, 2 or 5 times a power of ten, at most `lines` steps, ending on a step.
// shortcut: bars and lines start at 0 and a negative value stops the build, until a chart needs values below 0
export function niceScale(values, lines, file) {
  const bad = values.find((x) => x < 0);
  if (bad !== undefined) throw new Error(`${file}: ${bad} is below 0, and the chart starts at 0`);
  const max = Math.max(...values);
  if (!(max > 0)) throw new Error(`${file}: no value above 0 to scale`);
  const mag = 10 ** Math.floor(Math.log10(max / lines));
  // toPrecision keeps 5 × 0.00001 from printing as 0.000049999999999999996
  const step = [1, 2, 5, 10].map((m) => Number((m * mag).toPrecision(6))).find((x) => x >= max / lines);
  return { step, top: Number((Math.ceil(max / step) * step).toPrecision(12)) };
}
// Today's date where the Legislature sits, so a build after 4 p.m. Pacific doesn't move an event to "past" a day early
export const todayIn = (now) => now.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
