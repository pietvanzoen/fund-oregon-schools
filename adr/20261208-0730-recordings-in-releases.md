# Recordings are kept in GitHub releases, not in git

Status: accepted (2026-12-08, PR #366)

## Context
Legislative hearings are 1 to 4 hours long. The Legislature's player offers each one as a 96 kbps MP3, about 41 MB
per hour, so a 3-hour hearing is over GitHub's 100 MB file limit. The education committees alone come to an
estimated 14 to 18 GB per long session, and every committee to 60 to 80 GB. Rule 1 says to keep originals.

## Decision
`tools/fetch_sources.py` uploads every queued recording (`common.MEDIA`) as a file on a release named
`media-<year of the recording>`, with the path's `/` as `__` in the file name, and records that download URL as
`stored_at` on the recording's manifest line, next to its sha256. Recordings under `sources/` are gitignored; the
transcript (`<file>.txt`) is committed as before. The `transcribe` Action downloads a recording from `stored_at`,
checks the sha256, and transcribes it. Citations, transcripts and the site refer to a recording only by its
`sources/` path; only the manifest says where the file is, so moving the files means copying them and adding
manifest lines with a new `stored_at`.

## Options weighed
- **Releases** (chosen): free, with no limit on a release's total size or bandwidth (files under 2 GiB, up to 1,000
  per release), original files kept byte for byte, a public download link per file, and no new account or secret.
  Costs: files sit outside git history, so the manifest sha256 is what proves a copy is unchanged, and anyone with
  write access can delete one.
- **Git LFS**: one `.gitattributes` line, files pinned in history. But the owner pays for everyone's downloads: one
  clone of the archive with git-lfs installed spends the free 10 GiB of monthly bandwidth, and at a $0 budget LFS is
  then blocked for every clone until the next month. LFS files also can't be removed without deleting the repo.
- **A Cloudflare R2 bucket**: about $1 a month for every committee, free downloads, and next to future Cloudflare
  features (a player that opens at a cited second, Workers AI). Costs an API token as a secret and a second account
  the archive depends on. The likely next home; see "Revisit when".
- **Re-encode to 32 kbps Opus in git** (what `save_youtube.py` does for YouTube): free and simple, but the file
  isn't the original, and education hearings alone add about 5 GB a session to the repo.
- **A separate media repo**: keeps this repo text-only but still hits the 100 MB file limit and repo size.
- **Keep no audio** (source URL, sha256 and transcript only): free, but if the Legislature's copy goes, nobody can
  check a quote.

## Revisit when
The site needs to play recordings from a cited second, other features move to Cloudflare, a release nears 1,000
files, or GitHub changes release limits. The May 21, 2026 State Board recording stays in git: moving it would
rewrite history.
