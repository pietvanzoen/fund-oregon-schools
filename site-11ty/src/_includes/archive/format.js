// pattern: functional core
// Text and number formatters: AP dates, slugs, clipping, dollars.

export const plain = (s) =>
  s
    .replace(/\[(SRC|VID|NEWS|PPSARCH|DER):[^\]]+\]/g, "")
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
export const apDate = (iso, end) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${AP_MONTH[m - 1]} ${d}${end ? `-${Number(end)}` : ""}, ${y}`;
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
export const money = (r) =>
  r.unit === "%"
    ? `${r.value}%`
    : `$${thousands(String(r.value))}${{ $M: " million", $B: " billion", $: "" }[r.unit] ?? ` ${r.unit}`}`; // unit "$": whole dollars
// On a bar and in the gridline note, whole dollars of $1 million or more read as millions ($184.9 million); the text
// version keeps money()'s exact figure. A gridline step is a round number, so it drops the decimal ($50 million)
// A row's value with thousands separators and the row's own decimals, for tables that name the unit once
export const plainNum = (value) => {
  const d = (String(value).split(".")[1] || "").length;
  return Number(value).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
};
export const barMoney = (r, step = false) =>
  r.unit === "$" && Math.abs(Number(r.value)) >= 1e6
    ? `$${(Number(r.value) / 1e6).toFixed(step ? 0 : 1)} million`
    : money(r);
