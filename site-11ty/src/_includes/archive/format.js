// pattern: functional core
// Text and number formatters: AP dates, slugs, clipping, dollars.

// A citation tag, [SRC:...] and the like. Global: use it with replace, match or matchAll, which reset it
export const TAG_RE = /\[(?:SRC|VID|NEWS|PPSARCH|DER):[^\]]+\]/g;
// Text to match literally inside a RegExp
export function escapeRegex(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function toPlainText(s) {
  return s
    .replace(TAG_RE, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_]/g, "")
    .replace(/\s+/g, " ")
    .replace(/ ([.,;)])/g, "$1")
    .trim();
}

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
export function formatApDate(iso, end) {
  const [y, m, d] = iso.split("-").map(Number);
  const [em, ed] = end?.includes("-") ? end.split("-").map(Number) : [m, Number(end)];
  if (!end) return `${AP_MONTH[m - 1]} ${d}, ${y}`;
  if (em < m) return `${AP_MONTH[m - 1]} ${d}, ${y}-${AP_MONTH[em - 1]} ${ed}, ${y + 1}`;
  return `${AP_MONTH[m - 1]} ${d}-${em === m ? "" : `${AP_MONTH[em - 1]} `}${ed}, ${y}`;
}
export function formatApMonth(iso) {
  const [y, m] = iso.split("-").map(Number);
  return `${MONTH[m - 1]} ${y}`;
}
// Python-Markdown's toc slugify: drop tags and punctuation, spaces to hyphens
export function toSlug(h) {
  return h
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c))
    .replace(/&\w+;/g, "")
    .normalize("NFKD")
    .replace(/[^\p{ASCII}]/gu, "")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, "-");
}
export function truncate(s, n = 220) {
  return s.length <= n ? s : `${s.slice(0, n).replace(/\s+\S*$/, "")}…`;
}

export function toTermSlug(t) {
  return t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function formatThousands(s) {
  return s.replace(/^(-?\d+)/, (i) => i.replace(/\B(?=(\d{3})+(?!\d))/g, ","));
}
// A negative figure takes a minus sign before the $ (−$2.5 million), as formatFigure() writes it
function formatMinus(s) {
  return s.replace(/^(\$?)-/, "\u2212$1");
}
// One money formatter, so every chart writes money the same way. Styles: exact ($1,234.5 million), bar ($184.9 million
// for whole dollars), step ($185 million), node ($9.9 billion) and table ($43.6 million).
// shortcut: node and table take $M only (the sankey checks its rows), until another chart uses them
export function formatAmount(value, unit, style = "exact") {
  const n = Number(value);
  if (style === "node")
    return n >= 999.95
      ? `$${(n / 1000).toFixed(1)} billion`
      : `$${formatThousands(String(Number(n.toFixed(1))))} million`;
  if (style === "table") return `$${formatThousands(n.toFixed(1))} million`;
  if ((style === "bar" || style === "step") && unit === "$" && Math.abs(n) >= 1e6)
    return formatMinus(`$${formatThousands((n / 1e6).toFixed(style === "step" ? 0 : 1))} million`);
  if (unit === "%") return formatMinus(`${value}%`);
  return formatMinus(
    `$${formatThousands(String(value))}${{ $M: " million", $B: " billion", $: "" }[unit] ?? ` ${unit}`}`,
  );
}
export function formatMoney(r) {
  return formatAmount(r.value, r.unit);
}
// A row's value with thousands separators and the row's own decimals, for tables that name the unit once
export function formatPlainNumber(value) {
  const d = (String(value).split(".")[1] || "").length;
  return Number(value).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}
// A chart's value axis from 0: a step of 1, 2 or 5 times a power of ten, at most `lines` steps, ending on a step.
// shortcut: bars and lines start at 0 and a negative value stops the build, until a chart needs values below 0
export function computeNiceScale(values, lines, file) {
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
export function toLocalDate(now) {
  return now.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
}
