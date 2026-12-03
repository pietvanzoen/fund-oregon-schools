# Calculation chips say "sum" or "estimate"; "our" is read aloud only

Status: accepted (2026-12-02, PR #253). Chart annotations, and the bar charts' separate text version, are gone: [20261202-2144-simpler-bar-charts.md](20261202-2144-simpler-bar-charts.md).

## Context
Chips for our own figures (DER tags) and chart annotations said "our sum" or "our estimate". Topic analysis often
already says "by our estimate" next to the chip, and the chips made the analysis read as cluttered.

## Decision
The chip and the chart annotation show "sum" or "estimate"; "our " stays in the markup as screen-reader-only text.
The card still says "Our estimate" or "Our calculation", the chart's text version keeps "Our sum"/"Our estimate", and
sentences outside `topics/` still have to say "our sum" or "our estimate" (`check_citations.py`).

## Options weighed
- **Short chip, "our" read aloud (chosen):** shorter chips; screen readers still hear "our estimate". A sighted
  reader can take a bare "estimate" for a source's estimate, so a sentence that puts our figure next to a source's
  estimate keeps "by our estimate" in the text.
- **Short chip, no hidden text:** the same look, but screen readers hear only "estimate".
- **Keep "our sum" / "our estimate":** unambiguous, but longer chips and "by our estimate [our estimate]".

## Revisit when
Readers take a chip for a source's figure.
