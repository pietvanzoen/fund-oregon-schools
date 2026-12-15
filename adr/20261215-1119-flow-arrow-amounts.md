# Flow diagrams show amounts on arrows, filled from data rows

Status: accepted (2026-12-15, PR #463)

## Context
The `dollar-to-school` flow diagram showed where school money comes from but not how much (#416). A box stands for a
source's whole size (the General Fund is the whole state budget), so only an arrow can say how much one source puts
into another. The state amounts are two-year figures; local and federal ones are one-year figures.

## Decision
A flow arrow may carry an `amount`: a text, or a list of lines, that types no digits and shows figures only through
`{data/...}` or `{derived/...}` refs, read from the visual's `column` in its `unit`. The diagram draws it under the
arrow's start (above a side arrow, whose gap widens to fit), $1 billion and up in billions with one decimal, in the
picture and the text versions alike; the visual's own page cites each row for the exact figure. Arrow widths stay fixed. The
`subtitle` names the period and stage. Only the 2025-27 state arrows carry amounts.

## Options weighed
- **Amounts on arrows, filled from rows (chosen)**: one number per path, checked like every other visual figure.
  Costs a little layout code.
- **Amounts on boxes**: a box's whole size isn't what it puts in (the General Fund box would read $37 billion, not
  the $9.9 billion it puts into the State School Fund).
- **Arrow widths scaled to amounts**: the General Fund arrow is about 12,000 times the timber arrow, so small arrows
  would vanish.
- **Local, levy and federal amounts too**: one-year figures beside two-year state figures would mislead.

## Revisit when
A diagram needs amounts on two arrows leaving the bottom of one box (their labels would overlap), or one-year and
two-year figures in one diagram.
