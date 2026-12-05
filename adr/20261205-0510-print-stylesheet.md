# Printed pages list their sources as numbered notes

Status: accepted (2026-12-05, PR #PRNUM)

## Context
Printed pages lost what makes the archive checkable. Citation chips are icons that open a card, so on paper they said nothing.
Bar and pie charts are drawn with CSS backgrounds, which browsers leave out when printing, so charts printed blank. The
maintainer chose the option below on 2026-12-05 from before-and-after print previews.

## Decision
A `@media print` block at the end of `site.css` prints the page content only, in black on white. It keeps the fills in charts
(`print-color-adjust: exact`, charts only) and marks "Our analysis" with a left rule instead of a fill. `card.js` numbers the
chips on load and adds a "Sources cited on this page" list, built from the page's card data, that shows only in print. It
also opens the chart notes while printing.

## Options weighed
- **Numbered notes built in the browser (chosen)**: about 40 lines of JS and no build change. A topic page's list runs about
  two pages because each page set and each of our figures gets its own entry. A page printed with JS off has no numbers.
- **The chip's name printed inline with CSS** (`attr(aria-label)`): no JS, but no URLs, and the text gets busier.
- **A sources list written by the build**: works without JS, but adds HTML to every page and more code to `archive.js` for
  the same printed result.

## Revisit when
Readers find the source lists too long (merge entries per document), or someone needs printing to work with JS off.
