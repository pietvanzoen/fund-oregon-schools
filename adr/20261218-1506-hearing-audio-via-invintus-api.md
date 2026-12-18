# Hearing MP3 links are looked up through the Legislature's video player API

Status: accepted (2026-12-18, PR for #375)

## Context
Each hearing's MP3 (`m-download.invintus.com/<clientID>/<hash>_audio.mp3`) is offered by the Legislature's video
player, hosted by Invintus. The hash can't be built from the meeting; only Invintus's `Event/getDetailed` call
returns it, and that call needs an API key. On Dec 8, 2026 the archive chose to ask the Legislature for an approved
method first (#375) and to copy each link by hand meanwhile. The Legislature's help desk replied on Dec 17, 2026,
after checking with its development team: there is no Invintus API key the public can use, and the only way to
reach the video and audio files is through the Legislature's website, "where that key is used with the video player
provided to us via Invintus." The maintainer then decided (Dec 18, 2026) to automate the lookup with that key.

## Decision
For each new education hearing, the `watch-sources` Action reads its Meeting Materials page for the player's
`clientID` and `eventID`, then makes one `getDetailed` call with the key the player sends (`authorization:
embedder` and the `wsc-api-key` in Invintus's public `player.invintus.com/loader.js`, which every embed uses, the
Legislature's included). It puts the MP3 link in the watch digest, where triage queues it like any document. Each
hearing is looked up once, the day after it is held, with the archive's usual User-Agent naming the project. No
other Invintus endpoint is called, no other client or event is listed, and the key is fixed in the code: if
Invintus changes or blocks it, the lookup fails, the digest says to copy the link by hand, and the maintainer
decides what to do next.

## Options weighed
- **Call `getDetailed` with the player's key (chosen)**: no person needed between a hearing and its transcript.
  Costs: the help desk said the key is for the website's player, not for public use, and OregonAI's write-up says
  calling it directly goes against Invintus's terms (OregonAI/SessionGateway#123). Invintus could block the key or
  the runner. The archive's use is small (5 to 10 calls a week during session) and names itself.
- **Keep copying links by hand**: no terms question, but a person opens the player for every hearing.
- **Read the key from `loader.js` on every run**: survives a key change, but that would route around a block the
  Legislature or Invintus chose to make. Ruled out.
- **Download the MP3s by browsing the player in a headless browser**: same key, same terms question, far more
  requests and code.
- **Queue every hearing automatically**: skips the triage judgement on whether the agenda is on topic, and fills
  the media release with hearings nobody cites.

## Revisit when
Invintus or the Legislature objects or blocks the key, the Legislature publishes recording links or an approved
method, or the lookup fails on more than a couple of hearings in a row.
