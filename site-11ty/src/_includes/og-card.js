// pattern: imperative shell
// Link-preview cards (og:image): one 1200x630 PNG per page, drawn at build time with Satori (layout to SVG) and
// resvg (SVG to PNG); og-layout.js holds what the card shows. Why: adr/20261210-2213-link-preview-cards-at-build-time.md.
import fs from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";
import { buildCardTree, CARD } from "./og-layout.js";

function loadFont(weight) {
  return {
    name: "Lexend",
    weight,
    style: "normal",
    data: fs.readFileSync(new URL(`./fonts/lexend-${weight}.ttf`, import.meta.url)),
  };
}
const FONTS = [loadFont(400), loadFont(600), loadFont(700)];

export async function renderCard(page) {
  const svg = await satori(buildCardTree(page), { ...CARD, fonts: FONTS });
  return new Resvg(svg, { fitTo: { mode: "original" } }).render().asPng();
}
