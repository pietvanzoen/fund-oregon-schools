# PPS documents are archived here like any other source; the PPS archive is a finding aid

Status: accepted (2026-12-02, PR #265)

## Context
Portland Public Schools material was cited from the PPS rightsizing archive (timaelliott/save-our-schools) as
`[PPSARCH:...]` and never copied here, so a claim resting on a PPS document couldn't be checked from this archive
alone. Questions about how money gets from a district to its schools (and so to individual students) need district
documents, with PPS as the worked example. The PPS archive has no license, so its files and text can't be copied;
the documents it holds are public PPS records with their original URLs in its manifests.

## Decision
PPS documents go in `sources/districts/pps/`, fetched from PPS's own URLs (BoardBook, pps.net) through
`sources/_queue.csv`, and are cited as `[SRC:...]`. The PPS archive is used to find documents and their original
URLs, never as the copy. Existing `[PPSARCH:...]` citations stay valid until their document is archived here, then
switch to `SRC`, as NEWS citations do.

## Options weighed
- **Fetch originals from PPS's URLs, PPS archive as finding aid (chosen):** the archive is complete on its own,
  provenance comes from the original publisher, and nothing is copied from an unlicensed repo. Costs a queue row per
  document and some overlap with the PPS archive.
- **Copy files from the PPS archive:** quicker, but the repo has no license, and the manifest would point at a copy,
  not the publisher.
- **Keep citing PPSARCH only (the previous rule):** no overlap, but claims depend on another repo staying up and
  unchanged, and readers leave the site to check them.

## Revisit when
The PPS archive gets a license that allows reuse, or PPS documents start crowding out state-level sources.
