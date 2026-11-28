# Sanket

Learn Indian Sign Language; the camera checks your sign. DAIS HackED 2026 build.
Plan of record: `docs/PLAN.md`. Facts: `docs/FACTS.md`. Approved target pictures: `docs/targets/` (HTML source in
`docs/targets-src/`).

## Run it

```sh
python3 -m http.server 8000      # from this folder
# open http://localhost:8000/
```

No build step and no account. Progress stays in this browser (`localStorage` key `sanket.v1`). No video leaves the
device.

## What works now (S1)

- **Learn**: the lesson path by unit, today's minutes, signs to practise again.
- **One lesson end to end**: watch each sign (real ISLRTC clip, Play again, Slow at half speed, hand notes), a quick
  check (which sign is this?), and "Lesson done" with streak, week and the signs you know.
- **All 30 clips** (20 words and the numbers 1 to 10), re-encoded to H.264, 1.8 MB in all.
- Every other screen has its route and a plain "being built" page; later lanes fill them (`js/screens/README.md`).

## Folders

| Path | What |
|---|---|
| `index.html`, `css/`, `js/app.js` | the page, the look (ported from the target pictures) and the router |
| `js/ui/kit.js` | shared parts: frame, clip player, cards, tags, states |
| `js/screens/` | one module per screen; how to write one: `js/screens/README.md` |
| `js/engine/` | progress store, and the hand matching engine (`normalise`, `match`, `dtw`, `tips`, `gloss`, `speech`) |
| `js/data/` | `signs.json` (30 signs), `lessons.json` (3 units, 6 lessons of 5 signs) |
| `clips/` | the 30 clips, posters, sizes, and where each clip's printed word sits |
| `tools/` | `fetch_clips.py` (download and re-encode the clips), `find_labels.py` (find the printed word) |
| `tests/` | `node --test tests/` |

## Checks

```sh
node --test tests/data.test.mjs           # 30 signs, lessons, clips, posters, label boxes, progress store
python3 -I tools/fetch_clips.py --check   # "30 of 30 clips on disk, total 1.8 MB, codec h264"
python3 -I tools/find_labels.py --check   # "30 of 30 clips have a label box"
```

To fetch the clips again: `python3 -I tools/fetch_clips.py` (needs ffmpeg), then `python3 -I tools/find_labels.py`.

## Credits and choices

Clips: ISLRTC, Government of India, via data.gov.in. Details and every source file: `CREDITS.md`.
Choices already made: `DECISIONS.md`.
