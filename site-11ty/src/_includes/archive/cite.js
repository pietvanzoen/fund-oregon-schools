// pattern: functional core
// Citation chip cards: one per [SRC:...], [VID:...], [NEWS:...], [PPSARCH:...] or [DER:...] tag.

import path from "node:path";
import { BLOB } from "../site.js";

// A card for one citation chip; built per chip because the page number differs
export function buildCiteCard({ srcInfo, news, derived }, kind, body) {
  body = body.trim();
  if (kind === "SRC") {
    const [, p, page] = body.match(/^(.*?)(?:\s+p\.(\d+)(?:-\d+)?)?$/);
    const s = srcInfo[p] || {};
    const base = s.url || `${BLOB}sources/${p}`;
    const url = base + (page && p.toLowerCase().endsWith(".pdf") ? `#page=${page}` : "");
    return {
      kind: "Document",
      title: s.title || path.basename(p),
      url,
      external: true,
      lines: [formatCardMeta(s.url, [s.date && `Dated ${s.date}`, page && `cited at page ${page}`])],
      also: { label: "Archived copy", url: s.copy || `${BLOB}sources/${p}` },
      icon: "doc",
      chip: `${formatShortTitle(s.title || path.basename(p))}${page ? `, p.${page}` : ""}`,
      cls: "src",
    };
  }
  if (kind === "NEWS") {
    const r = news[body] || {};
    return {
      kind: "News report",
      title: r.title || body,
      url: r.url,
      external: true,
      lines: [[r.outlet, r.date].filter(Boolean).join(", ")],
      icon: "news",
      chip: `${(r.outlet || "news").split("/")[0]}`,
      cls: "news",
    };
  }
  if (kind === "DER") {
    const r = derived[body] || {};
    const est = r.kind === "est";
    return {
      kind: est ? "Our estimate" : "Our calculation",
      title: r.label || body,
      external: true,
      url: `${BLOB}analysis/derived/${body.split("/")[0]}.csv`,
      lines: [r.method && `Method: ${r.method}`, r.assumptions && `Assumes: ${r.assumptions}`].filter(Boolean),
      icon: "calc",
      chip: est ? "estimate" : "sum",
      sr: "our&nbsp;", // a plain space would collapse and copy as "ourestimate"; read aloud, not shown: the chip stays short, the card says "Our estimate"
      cls: "der",
    };
  }
  if (kind === "PPSARCH")
    return {
      kind: "Other archive",
      title: "Portland Public Schools research archive",
      url: "https://github.com/timaelliott/save-our-schools",
      external: true,
      lines: [body],
      icon: "archive",
      chip: "PPS archive",
      cls: "pps",
    };
  const [p, ts] = body.split("@");
  const file = Object.keys(srcInfo).find((k) => k.startsWith(`${p}.`)); // VID paths leave out the extension
  const s = srcInfo[file] || {};
  const sec = ts ? ts.split(":").reduce((a, n) => a * 60 + Number(n), 0) : 0;
  // YouTube opens at the cited second; other players can't be linked to a time
  const at = ts && /youtube\.com|youtu\.be/.test(s.url || "") ? `${s.url.includes("?") ? "&" : "?"}t=${sec}` : "";
  return {
    kind: "Recording",
    title: s.title || path.basename(p),
    url: s.url ? s.url + at : null,
    external: true,
    lines: [formatCardMeta(s.url, [s.date && `Dated ${s.date}`, ts && `cited at ${ts}`])],
    also: file ? { label: "Archived copy", url: s.copy || `${BLOB}sources/${file}` } : undefined,
    icon: "video",
    chip: `${formatShortTitle(s.title || "Recording")}${ts ? `, ${ts}` : ""}`,
    cls: "vid",
  };
}

// A card's source line: the publisher's domain, then date and place cited
export function formatCardMeta(url, parts) {
  const host = url ? new URL(url).hostname.replace(/^www\./, "") : "";
  return [host, parts.filter(Boolean).join(", ")].filter(Boolean).join(" · ");
}

export function formatShortTitle(t) {
  t = t.split(" (")[0];
  const head = t.split(": ")[0];
  t = head.length >= 8 ? head : t;
  return t.length <= 48 ? t : `${t.slice(0, 46).replace(/\s+\S*$/, "")}…`;
}
