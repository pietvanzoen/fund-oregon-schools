# Hearing MP3 links stay copied by hand; the owner is alerted to new hearings

Status: accepted (2026-12-18, PR #515)

## Context
Each hearing's MP3 (`m-download.invintus.com/<clientID>/<hash>_audio.mp3`) is offered by the Legislature's video
player, hosted by Invintus. The hash can't be built from the meeting; only Invintus's `Event/getDetailed` call
returns it, and that call needs an API key. On Dec 8, 2026 the archive asked the Legislature for an approved method
(#375). Its help desk replied on Dec 17, 2026, after checking with its development team: there is no Invintus API
key the public can use, and the only way to reach the video and audio files is through the Legislature's website,
"where that key is used with the video player provided to us via Invintus."

## Decision
A person keeps copying each wanted hearing's MP3 link from the player into `sources/_queue.csv`. To make that step
prompt, the `watch-sources` Action starts any digest comment that lists new hearings with a mention of the repo
owner, so GitHub emails them.

## Options weighed
- **Copy by hand, with a mention (chosen)**: no use of a key the Legislature says isn't for the public, and no
  new code beyond one workflow line. Costs a person a few minutes per hearing (5 to 10 a week during session).
- **Call `getDetailed` with the player's key**: built and verified on a GitHub runner (Dec 18, 2026, PR #515's first
  version): it returned the links that had been copied by hand. Dropped by the maintainer the same day: the help
  desk said the key is for the website's player, and OregonAI's write-up says direct calls go against Invintus's
  terms (OregonAI/SessionGateway#123).
- **Download through a headless browser on the player page**: same key, same terms question, more requests.
- **An email or chat message from the Action**: needs a mail or chat secret; GitHub's own mention email does the job.

## Revisit when
The Legislature publishes recording links or an approved method, or Invintus offers a public API.
