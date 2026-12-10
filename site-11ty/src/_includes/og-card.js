// Link-preview cards (og:image): one 1200x630 PNG per page, drawn at build time with Satori (layout to SVG) and
// resvg (SVG to PNG). Why: adr/20261210-2213-link-preview-cards-at-build-time.md. Colours and type follow
// site-11ty/design/README.md; swap MARK_SVG and the styles here when the commissioned logo mark arrives.
import fs from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";

export const CARD = { width: 1200, height: 630 };

// The card's path for a page URL: / -> /og/index.png, /topics/formula/ -> /og/topics/formula.png
export const cardPath = (url) => `/og${url === "/" ? "/index" : url.replace(/\/$/, "")}.png`;

const font = (weight) => ({
  name: "Lexend",
  weight,
  style: "normal",
  data: fs.readFileSync(new URL(`./fonts/lexend-${weight}.ttf`, import.meta.url)),
});
const FONTS = [font(400), font(600), font(700)];

export const TAGLINE = "Following the money behind Oregon's schools";

// The site's one picture: a dotted trail on a white tile, ending in a gold marker (layout.js puts it in the masthead)
export const MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="10" fill="#fff"/><path d="M8 30 C 16 30, 14 16, 22 18 S 29 11, 32 10" fill="none" stroke="#005eb8" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 5.5"/><circle cx="32" cy="10" r="4" fill="#ffb81c"/></svg>`;
const MARK = `data:image/svg+xml;base64,${Buffer.from(MARK_SVG).toString("base64")}`;

const h = (type, style, ...children) => ({ type, props: { style: { display: "flex", ...style }, children } });
const mark = (size) => ({ type: "img", props: { src: MARK, width: size, height: size } });
const address = (url) => `oregonedtrail.org${url === "/" ? "" : url.replace(/\/$/, "")}`;

// The home page: the site name and what it is, on the masthead blue
function homeCard(description) {
  return h(
    "div",
    {
      width: "100%",
      height: "100%",
      flexDirection: "column",
      background: "#005eb8",
      color: "#fff",
      padding: "96px 80px 44px",
    },
    h(
      "div",
      { alignItems: "center", gap: 32 },
      mark(96),
      h("div", { fontSize: 72, fontWeight: 700 }, "Oregon Ed Trail"),
    ),
    h("div", { fontSize: 44, fontWeight: 600, lineHeight: 1.25, marginTop: 56 }, TAGLINE),
    h("div", { fontSize: 28, lineHeight: 1.45, marginTop: 28, color: "#e8f1fa", maxWidth: 1000 }, description),
    h("div", { position: "absolute", left: 80, bottom: 44, fontSize: 24, color: "#e8f1fa" }, "oregonedtrail.org"),
  );
}

// Any other page: masthead bar, the page's kind as a pill, its title, its address. Long titles get a smaller size,
// then are cut at three lines
function pageCard({ url, title, kind }) {
  const size = title.length <= 50 ? 64 : title.length <= 90 ? 54 : 46;
  return h(
    "div",
    { width: "100%", height: "100%", flexDirection: "column", background: "#f0f4f5", color: "#212b32" },
    h(
      "div",
      { alignItems: "center", gap: 22, background: "#005eb8", color: "#fff", padding: "0 64px", height: 150 },
      mark(72),
      h(
        "div",
        { flexDirection: "column" },
        h("div", { fontSize: 40, fontWeight: 700 }, "Oregon Ed Trail"),
        h("div", { fontSize: 24, color: "#e8f1fa", marginTop: 6 }, TAGLINE),
      ),
    ),
    h(
      "div",
      { flexDirection: "column", alignItems: "flex-start", padding: "48px 64px 0" },
      kind
        ? h(
            "div",
            {
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: 1.8,
              textTransform: "uppercase",
              color: "#003087",
              background: "#e8f1fa",
              border: "2px solid #b9d3ee",
              borderRadius: 999,
              padding: "6px 20px",
              marginBottom: 26,
            },
            kind,
          )
        : "",
      h(
        "div",
        { display: "block", fontSize: size, fontWeight: 700, lineHeight: 1.15, maxWidth: 1072, lineClamp: 3 },
        title,
      ),
    ),
    h("div", { marginTop: "auto", padding: "0 64px 44px", fontSize: 24, color: "#4c6272" }, address(url)),
  );
}

export async function renderCard(page) {
  const svg = await satori(page.url === "/" ? homeCard(page.description) : pageCard(page), { ...CARD, fonts: FONTS });
  return new Resvg(svg, { fitTo: { mode: "original" } }).render().asPng();
}
