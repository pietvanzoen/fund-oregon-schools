# RUNBOOK: adding and refreshing sources

Answering questions needs none of this; see `.claude/plugins/fund-oregon-schools/skills/fos-research/SKILL.md`.

## Add a document (most common)
With Claude, `/fos-lead` does all of this for a lead and vets each document before merging. By hand:

1. Find the official URL (prefer the agency's own PDF over a news write-up). Copy it from a link on the agency's
   page; don't build it from a file-name pattern (dated names change when a document is revised).
2. Add a row to `sources/_queue.csv`: `url,path,title,date,kind,notes`. Pick `path` by the conventions in
   `.claude/rules/sources.md` (e.g. `fiscal/oea/2026-11_forecast.pdf`, `legislature/olis/2027R1/<docId>_<slug>.pdf`).
   End `notes` with `from: <page URL>` (the page the link was on), so a dead link can be re-found there.
3. Commit to `main` (or merge a PR). The **fetch-sources** Action runs on any change to the queue: it downloads
   new rows, writes `<file>.txt`, OCRs PDF pages with little text (see OCR below), appends to `sources/_manifest.jsonl`, runs the citation check and commits.
   It also runs on pushes to `claude/**` branches and commits the fetched files back to that branch, so an
   agent's PR can queue documents and cite them in one go. `python3 tools/check_sources.py` (also in CI) checks
   queue rows and that every archived file has a manifest line.
   The Action pushes with a deploy key (secret `FETCH_DEPLOY_KEY`, key listed under Settings → Deploy keys with
   write access), because the `main` ruleset requires PRs and only lets roles and deploy keys bypass it.
4. You can also start it by hand: Actions → fetch-sources → Run workflow (tick "refresh" to re-download everything).
5. Downloads are retried (3 attempts, on timeouts, connection errors, 429 and 5xx). If any row still fails, the run
   still commits what did download, then turns red; the job summary lists each failed path, error and URL. Failed
   rows stay in the queue: re-run the workflow, or fix the URL if the error is a 404.

Why an Action: Claude's cloud sandbox can't reach oregon.gov or olis.oregonlegislature.gov; GitHub's runners can.
On your own computer `python3 tools/fetch_sources.py` does the same (needs `pdftotext` from poppler for PDF text;
`tools/ocr_pdfs.py` also needs `tesseract`).

## Automatic merge of vetted sources PRs
After `fos-lead` vets every document on a sources PR it adds the `vetted` label. The `source-pr-gate` Action
(`tools/source_pr_gate.py`) then approves the PR and turns on auto-merge, but only if the PR adds new files under
`sources/` and nothing else: no changed or removed file, nothing in `_prior/` or `orgs/`, the queue and manifest only
gain lines, every new manifest URL (and where it redirected) is on a host `check_sources.py` treats as official (government sites plus BoardBook, Invintus and the Oregon Encyclopedia), every added document has a manifest line and every queued row was
fetched on the branch. Anything else waits for the maintainer, with the reasons in the run summary. A push after
labelling removes the label, and the ruleset's "dismiss stale approvals on push" drops the approval (keep it on).
The watch-triage run never adds it. Why: `adr/20261218-1704-auto-merge-vetted-source-prs.md`.

Setup (maintainer, once): Settings → General → "Allow auto-merge"; Settings → Environments → new environment
`source-auto-merge` with deployment branches limited to `main` and a secret `SOURCES_APPROVE_TOKEN` (the approving
account's token, pull requests: write on this repo only); a `vetted` label. The merge uses `COPILOT_REVIEW_TOKEN`
(pietbot), so it starts the Pages deploy on `main`.

## Weekly refresh
The Action re-fetches everything on Monday mornings. A changed document keeps its old copy in `<dir>/_prior/`
and is logged in `sources/_versions_log.csv`. A document removed or moved upstream shows up as a failed download
(the run turns red); the archived copy stays. So does a PDF, spreadsheet or Word file whose download isn't that format (a bot check or error page
served as a normal response): it fails the same way and is never saved over the archived copy. Watch `gov/budget/grb_page.html` around Dec 1 for the 2027-29
budget link, then queue the budget PDFs themselves.

## Watched feeds
The `watch-sources` Action runs daily (`tools/watch_sources.py`). It reads the feeds in `watch/feeds.csv`, keeps new
press releases and bills that match a school-funding keyword (in the title or description; a bill's catch line or
"relating to" clause) and that aren't queued yet, adds archived documents whose text
changed in the weekly refresh, and posts them to the open issue labelled `watch-digest` (it opens one if none is
open). Items it has looked at are listed in `watch/seen.txt`, so each one appears once.

- **Add a feed:** a row in `watch/feeds.csv`: `kind` is `rss` for an RSS feed, or `links` for a page whose post links
  all contain `match` (the Governor's newsroom). Take the URL from a link on the agency's own page.
- **Hearings:** the `hearings` row queries the Legislature's open data API for the committees named in its
  `$filter` (House and Senate Education, Ways and Means Education) and lists each held meeting once, linked to its
  Meeting Materials page (video, agenda, Recording Log). Add a committee by adding its code to the filter. The
  recording's download link has to be copied from the player by hand (see "Hearing video" below).
- **Bills:** the `measures` row queries the API for every measure filed in one session and lists each one whose
  catch line or "relating to" clause matches a keyword, linked to its OLIS overview page. Presession-filed bills
  appear about two weeks before the session starts (the 2025 ones were posted Dec 31, 2024), so the first run lists
  a few hundred; the Action splits a long digest across comments. Change the `SessionKey` in the row for each new
  session.
- **Triage:** a scheduled session works the digest weekly by the `fos-watch-triage` skill and leaves a sources PR for
  the maintainer to merge; by hand, the same rules apply. The digest is a list of leads, not sources. For each item: queue the document (Add a document, above),
  add a news record, draft an issue, or drop it with one line saying why. Then comment what was done and close the
  issue; the next run opens a new one. Nothing is quoted or cited from the digest itself (CLAUDE.md rule 1).
- **A red run** means a feed couldn't be read or listed no items: check its URL, or whether the page layout changed.

## Committee meetings on the timeline
The `olis-calendar` Action runs every morning (`tools/olis_calendar.py`,
`adr/20261218-1246-olis-calendar-action.md`). It reads the Legislature's open data API for meetings from two weeks before that day on (to settle
early rows whose meeting has passed)
of the Ways and Means committee and its Education Subcommittee and the Senate and House Education committees, and
the revenue committees' forecast meetings. It archives each meeting's agenda (or, until the agenda is posted, the
meeting's record), writes a row per meeting in `analysis/timeline.md` cited to it, and opens or updates one PR from the branch `calendar/olis`.

- **Key or minor:** a row ends with `(minor: no K-12 funding item on the agenda)` unless an agenda item's title
  names funding, the formula, the Quality Education Model, reserves, a forecast or the Department of Education, or a
  budget (except in the full Ways and Means committee, which hears every agency's budget), or its bill is in
  `analysis/bills.csv`. Check each call against the agenda before merging: delete the marker to make a row key, or
  write `(minor: <your reason>)`, in your own words and with no parentheses in the reason, to make one minor (a row carrying the tool's own wording is redecided each run). Later runs keep a row that's
  key on `main` key, and keep your own minor reason.
- **Before the agenda:** a scheduled meeting of the Ways and Means, Education Subcommittee or Education committees
  gets a row as soon as the Legislature lists it, ending `agenda not posted yet` and cited to the meeting's record
  from the API (`legislature/olis/<session>/meeting_<code>_<YYYY-MM-DD-HHMM>.json`). It counts as key until the
  agenda is posted; then the agenda's row replaces it and is called key or minor as above (your own
  `(minor: <reason>)` on an early row is kept). An early row whose meeting passed before the next run is settled on
  that run, up to two weeks back: replaced by the agenda's row, or dropped if the meeting was cancelled. In the 2025 session,
  meetings were posted a median of about five days ahead (`PostedDate`, which may be the latest revision).
- **Corrections:** each run rewrites the rows it wrote (`<committee> meets, <time>: ...`, cited only to agendas or
  meeting records) that are dated that day or later, and drops a meeting that was cancelled or moved. To keep your own wording, reword the start or add a citation: the row is then yours, and the tool
  neither rewrites it nor drops it if the meeting is cancelled. Each run rebuilds the branch from `main` (and pushes
  only when its rows changed), unless your commit is on top: then it leaves the branch alone until you merge, so
  merge an edited PR soon. A revised agenda is
  re-fetched by the weekly refresh on `main`.
- **Not automated:** Quality Education Commission meetings, interim legislative days and session deadlines are
  added by hand, as rows cited to their own sources.
- **Type:** every row the tool writes is a Public meeting (`adr/20261219-0110-timeline-event-types.md`). A type you
  set on one of its rows is kept.
- **Feeds:** the site builds `/timeline.ics` from key rows dated today or later, and `/meetings.ics` from those of
  them typed Public meeting, so a scheduled meeting is in both from the start and drops out if its agenda is minor.
- **A red run:** at the PR step, Actions can't open PRs in this repository (Settings > Actions > General > "Allow
  GitHub Actions to create and approve pull requests"); the branch is pushed, so a PR can be opened by hand. At the
  last step, an agenda failed to download: it stays queued (cited as pending on the PR) and the next run retries it.

## Things the fetcher can't do
- **Hearing video.** The Legislature's player (Invintus) has a download link for each hearing's MP3. Queue that
  link like any document, path `legislature/video/<date>_<committee>.mp3`, with the Meeting Materials link in the
  notes (the transcript's spelling hints come from it), and cite
  `[VID:legislature/video/<date>_<committee>@H:MM:SS]`. The fetcher uploads recordings to the `media-<year>` release
  instead of committing them, and records the download URL as `stored_at` in the manifest; the transcript is
  committed next to the path (`adr/20261208-0730-recordings-in-releases.md`). Run by hand, `fetch_sources.py` needs
  the `gh` CLI signed in to upload. The player's link isn't on any Legislature page the fetcher can read, so
  finding it is still a step for a person (watch digest, "New hearings").
  For a recording on YouTube (State Board meetings, press conferences), the maintainer runs
  `python3 tools/save_youtube.py URL PATH TITLE DATE` on their Mac (needs `brew install yt-dlp ffmpeg deno` and
  `pipx install mlx-whisper`). It saves the audio as 32 kbps mono Opus (`PATH` ends in `.webm`), appends the
  manifest line and writes the transcript with mlx-whisper `whisper-large-v3-turbo`; it reports any stretch
  where Whisper repeated one line (the transcript has a gap there). Push to a `claude/**` branch: the
  `transcribe` Action skips files that already have a transcript.
- **Pages behind scripts or logins.** Save from a browser and add a manifest line by hand (url, fetched_at, sha256).
- **Email replies** to a question or records request sent for the archive. Archive an attachment (a contract, a
  report) as its original file. Archive the reply itself only when the analysis needs something it says and no
  other citable source says it; otherwise leave it out and name the reply in the manifest note of anything it
  came with. When you do archive one, save it as `sources/<agency or district folder>/correspondence/<date>_<slug>.txt`:
  the header lines (sender, cc, subject, date), the body and the signature's name and titles, verbatim, then the
  quoted message it answers (its headers and body), so the answer reads against the question as sent. Leave out
  email addresses of members of the public (the maintainer's included), phone numbers, links and notices a mail
  system added; join line breaks from a PDF print and say so. Add a manifest line by hand
  (`url` empty, `fetched_at` when the reply arrived) with notes saying what was asked, what was left out and any
  formatting changes. Why:
  `adr/20261124-1755-agency-email-replies-as-text.md`.
- **News.** Don't archive articles. Add a record to `sources/news/index.jsonl`: id `NEWS-YYYYMMDD-outlet-N`, date,
  outlet, title, url, a summary in your own words, key facts, and at most short quotes (< 25 words). To correct
  a record, recheck it against the article and add a dated `note` saying what changed (`.claude/rules/sources.md` rule 6).

## OCR
After each fetch, `tools/ocr_pdfs.py` looks at every archived PDF without a `<file>.pdf.ocr.txt`. Pages that have an
image and under 200 characters of extractable text (slides whose tables and charts are pictures, scans) are OCR'd
with tesseract. It writes `<file>.pdf.ocr.txt`: the `.txt` text with each OCR'd page's OCR text added below a
`--- OCR of this page ...` line, so page numbers and exact text stay the same. `tools/doc.py`, `tools/search.py` and
the citation check read it in place of the `.txt`. OCR misreads characters and numbers: check the PDF page before
quoting or copying a figure from below that line. To redo a file, delete its `.ocr.txt` and rerun fetch-sources.
A page with more text than that but a chart as a picture isn't OCR'd; look at the PDF page for those.

## Transcripts
The **transcribe** Action runs on pushes to `main` and `claude/**` that add audio/video under `sources/` or change
the manifest (fetch-sources adds a manifest line for each recording it uploads to a release, and the Action
downloads it from `stored_at`). For each media file without one, it writes a machine transcript next
to it, `<file>.txt` (e.g. `x.mp4.txt`), one `H:MM:SS text` line per segment, and commits it. It never touches
the media file or an existing transcript; delete the transcript and rerun to redo it. For files added before
the Action existed, or a push it missed: Actions → transcribe → Run workflow (on the branch that has the files).
It uses faster-whisper `large-v3-turbo` on CPU: 4.9x real time on a test recording, but 2x on the 2-hour Dec. 1, 2026
hearing (64 minutes), so allow about 1.5 hours per 3-hour hearing. Each recording gets its own job, up to 10 at
once (a job ends at 6 hours), and one job commits all the transcripts. For a hearing (a queue row whose notes give its
Meeting Materials link), `tools/hearing_prompt.py` gives the model spelling hints: the committee's members, the
speakers on the agenda, the documents' submitters and staff, from the Legislature's open data. The transcript's
second line lists them. They go in as faster-whisper `hotwords` with `condition_on_previous_text` off: with it on,
the model looped on "Thank you." and dropped most of each hearing (Dec. 8, 2026 test). Lines are then whole
sentences, so timestamps are every 10 to 30 seconds. Transcripts are machine-made: verify every quote by listening at the timestamp before citing it.

## Checking a quote against a recording
The transcript finds the moment; a person who listens confirms the quote. A session that can't listen asks the
maintainer (in the session, or in a `needs-human` issue) and gives them:
- **A link to the moment.** For YouTube, the manifest's `url` with `t=<seconds>` added (`?t=` or `&t=`), about
  20 seconds before the quote so the lead-in is heard: 2:28:47 → `https://youtu.be/geKi7gkUryU?t=8907`. Adding
  `t=` to an archived URL is fine; it's not a guessed link. For other recordings, the `H:MM:SS`.
- **A link to where someone else names the speaker right after they speak**, to compare the voice. Meeting
  protocol helps: speakers address the chair, then whoever asked, so a reply that names only the chair ("Chair
  Scurlock, thank you for the question") means the chair just spoke, and a member who opens with "Thank you, Chair
  Scurlock" was just called on by the chair. Search the transcript for the name and its misspellings. A roll call
  gives one word of their voice, so use it only as a backup.
- **What to confirm:** the exact words, including where the sentence ends (check them against any news or
  advocacy version too); who is speaking, and the evidence (named aloud, chairing the vote, same voice); the second
  the quoted words begin, read off the player, which goes in the citation (Whisper's line times are a few seconds
  off); and any outcome the analysis states, such as a vote.
- **Names:** spell them from an archived roster or document (Board Actions, a member page), not from the
  transcript or by ear. On the May 21, 2026 State Board recording Whisper wrote "Sherlock" and "Skirlock" for
  Chair Scurlock, and Director Wofford was heard as "Walker" (an ODE staff member presenting that day).
Put the evidence in the quote's `context` and `confidence`, and say in the PR who listened.

## After adding sources
- Update `analysis/` and swap NEWS citations for SRC ones where a primary document now exists.
- `make check` must pass (CI's check job runs the same targets; `make` lists them all).
- If a data file or derive script changed, run `make derive` and commit `analysis/derived/`; CI reruns
  them and fails if the output differs.
- To see the pages as readers will: `make serve` (http://localhost:8080). CI runs
  the same build on every PR; it fails on a broken internal link, a link to a `#section` the page has no id for, a formula calculator column with no description (or a description with no column), an unknown `[[id]]`, or invalid HTML or an
  accessibility error in the built pages (html-validate).

## Search misses
Research PRs list queries that missed a page the agent then found another way (`fos-work-issue` steps/pr.md,
item 8). Once a month, or after about 10 new misses, turn them into eval questions:
1. `gh api 'repos/pietvanzoen/oregon-ed-trail/pulls?state=closed&per_page=100&page=1' > /tmp/prs.json` (add
   `page=2` and so on for older PRs), then `python3 tools/search_misses.py /tmp/prs.json > /tmp/misses.csv`.
2. A row with a `rank_now` is found now: skip it. For each row without one, read the gold page and add a row to
   `tools/tests/search_eval/questions.csv`: the next `q` id, the query as `question`, the answer the page states,
   the gold, and origin `log`. Skip a miss whose page doesn't answer the query.
3. Group the new rows by why search misses them (a table with no headers, a spreadsheet, a long HTML page, wording
   the page doesn't use) and open or update an issue for the most common cause (#431 holds the known ones).
4. `python3 tools/eval_search.py --write-baseline` and open a PR with the rows and the baseline. A later search PR
   that fixes the cause shows it in the eval, and CI keeps it fixed.
