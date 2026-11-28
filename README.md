# Sanket (संकेत, "sign")

Sanket is a free web app that teaches Indian Sign Language (ISL) to hearing people: a parent, a sibling, a classmate or a
teacher. You watch real clips signed by deaf signers, take a quick quiz, and then copy the sign in front of your camera.
The camera checks your hand and answers "Got it", "Close" (with one tip) or "Try again". A second screen, Interpret,
turns a typed or spoken sentence into ISL clips. Everything runs in your browser. There is no server, no account, no
payment and no adverts. It was built for DAIS HackED 2026, SDG 4 (Quality education), prompt 4.1 "Learning in a language
you don't speak". It is a learning helper. It is not a translator and not a replacement for a human interpreter.

**Live app:** https://ishaanjayaswal-dotcom.github.io/sanket/ (placeholder until the page is switched on)

**How the code works, part by part:** [WALKTHROUGH.md](WALKTHROUGH.md)

This README matches commit `04b21ac`.

## Run it on your computer

You need Python 3 and Chrome. There is nothing to install and nothing to build.

```
python3 -I tools/serve.py
```

Then open http://127.0.0.1:8790/ in Chrome. The camera works on `127.0.0.1` and on `https://` pages. To use another
port, add it: `python3 -I tools/serve.py 9000`.

Run the tests:

```
npm test
```

`npm test` runs `node --test tests/*.test.mjs`. At commit `04b21ac` the 9 test files pass 141 tests with 0 failures. The
browser journeys in `journeys/` need `npm install` first, then `npm run journeys`.

## What works

- **Learn:** 30 signs (20 words and the numbers 1 to 10) in 6 lessons of 5 signs. Each sign is a real ISLRTC clip with a
  slow button, replay and written hand notes.
- **Quick check:** after the clips, a quiz. The word printed on each clip is covered so it does not give the answer away.
- **Camera check:** 9 of the 30 signs: Hello, Thank you, Please, Water, Yes, No, Good, One and Two. The camera finds 21
  points on each hand and compares them with stored examples (7 takes per sign, 63 in all). It answers in three bands.
  If it cannot see your hands it says "I can't see your hands" and does not mark you wrong.
- **Interpret, you speak and it signs:** type or speak a sentence. It drops small words, puts the question word last and
  plays a clip for each word it has. A word with no clip shows as plain text.
- **Interpret, they sign and it reads:** the camera reads one of the 9 camera signs. If two signs are close it asks "Was
  it A or B?".
- **Dictionary, You page, progress:** search the 30 signs. Your streak and checked signs are saved on your device only.
- **Record page:** records new examples in the browser and downloads them as a file.

## What it does not do

- It does not see your face or body, and both are part of a sign.
- It cannot follow fast two-hand signs where the hands touch or cross.
- It has no letters, because there are no letter clips.
- It checks only 9 of 30 signs. Bad, Three and Food were planned for the camera and moved to watch only, because the
  check could not be trusted for them. The reasons are in [WALKTHROUGH.md](WALKTHROUGH.md).
- It does not read sentences or signs it was not shown.
- A deaf ISL signer has not checked the app, the hand notes or the simple grammar rule yet.
- It does not work offline.
- The independent code audit is not clean. `AUDIT-r2.md` (at commit `6df9166`) left four Musts open. Fix round 2
  (`04b21ac`) addresses two of them (A4, B1) and was not re-audited. As far as the files show, two remain: a Water take
  played backwards can score "Got it" on 3 of 7 takes (A1), and Interpret can show a word from a single "Close" match
  without asking (B2). The full list of smaller gaps is in `FOLLOWUPS.md`.

## Privacy, in plain words

This matches what the app says on its "How the camera check works" page (`js/screens/limits.js`).

- The camera sees your hands as points, not as a picture. The points are worked out in your browser on your device. No
  video, no photo and no hand points are sent anywhere.
- Your progress is saved on your device only.
- To work, the app downloads its fonts and the hand finder (about 10 MB) from Google and jsDelivr. Like any web
  download, those requests show Google and jsDelivr your device's internet address and browser. Nothing from your
  camera and none of your progress is sent to them. The hand finder's own usage report to Google is blocked in code (`guardFetch` in `js/engine/landmarks.js`, tested
  in `tests/privacy.test.mjs`). That test is not a network capture.
- Speak to sign: in Chrome the browser sends the sound of your voice to Google to turn it into text. That is Chrome's own
  feature, and it needs the internet. Typing always works and sends nothing. The app does not yet say this next to the
  microphone (`FOLLOWUPS.md`, A17).

## How the camera check was tested

What was measured, and what was not.

| Test | Result | Where it comes from |
|---|---|---|
| Automatic tests | 141 pass, 0 fail | `npm test`, run at `04b21ac` |
| Held-out examples: leave one take out, score it against the rest | 62 of 63 "Got it", 1 "Close" | `eval/thresholds.json`, from `node eval/thresholds.mjs` |
| First page load on a phone | 0.16 MB, 18 requests | `docs/qa/T3.md`, measured at `4c590e9` |
| Hand finder download | 10.62 MB | `docs/qa/T3.md`, T3-8, measured at `4c590e9` |
| Camera ready on simulated Fast 3G | 62.9 s | `docs/qa/T3.md`, T3-8, measured at `4c590e9` |
| Stranger signs 12 signs 5 times (target 48 of 60) | **not measured** | `js/data/results.json` |
| Person who recorded examples (target 54 of 60) | **not measured** | `js/data/results.json` |
| Wrong sign on purpose, real people (target 2 or fewer of 24) | **not measured** | `js/data/results.json` |
| Speed on a phone (target 15 frames a second) | **not measured** | `js/data/results.json` |
| 10 test sentences for speak to sign | **not run as a table** | `js/data/results.json` |

Read the "62 of 63" with care. All 63 examples come from one signer: the ISLRTC clip, 7 takes per sign for 9 signs
(`eval/recordings/`). It says how well that signer's own takes match each other. It does not say how a stranger will
score, and strangers will score worse (`DECISIONS.md`, decision 14). When recordings from at least two more people are
added, the same command switches to leave-one-person-out and gives a stranger number.

A fake-camera journey (`journeys/camera-real.spec.mjs`) plays each sign's own clip into the camera. `AUDIT-r2.md` quotes
9 of 9 own signs and 0 of 9 wrong signs reading "Got it" from the fix lane. The auditor did not re-run it, and neither
did we for this README, so treat it as reported, not confirmed.

## The AI tools used

AI tools wrote the code. The hackathon rules allow this if the tools are named. Ishaan Jayaswal, a Grade 9 student,
directed the work, reviewed what came back and made the decisions in `DECISIONS.md`. He can explain every part of the code
([WALKTHROUGH.md](WALKTHROUGH.md)).

| Tool | What it did |
|---|---|
| Claude Opus 5.5 (Anthropic) | The foundation (look, page frame, shared parts, sign list, clip fetch) and the engine fixes |
| Claude Sonnet 5.5 (Anthropic) | The screens, the first version of the engine, the tests and the tester runs |
| GPT 6.2 Sol (OpenAI) | The code audits (`AUDIT.md`, `AUDIT-r2.md`) |
| Gemini 4 Neon (Google) | The plan diagrams |
| Claude Fable 5.2 (Anthropic) | The orchestrator and advisor: planned the work and handed it out |

## Credits

- **Sign clips:** the Indian Sign Language Research and Training Centre (ISLRTC) dictionary, published by the Government of
  India and listed on data.gov.in. Deaf signers sign every clip. ISLRTC's FAQ (question 23, read 28 November 2026) allows
  use for teaching and ISL technology with credit, and not for sale. Sanket is free and credits ISLRTC.
- **The copy we fetched from:** a public copy of the dictionary on Hugging Face, a third party's upload:
  https://huggingface.co/datasets/silentone0725/Indian_Sign_Language_Data.gov_Rencoded. The source file for each sign is in
  [CREDITS.md](CREDITS.md). We re-encoded the clips to 480p H.264 and changed nothing else.
- **Hand finder:** MediaPipe Hand Landmarker (Google, Apache 2.0 licence).
- **Fonts:** Baloo 2 and Inter from Google Fonts (SIL Open Font Licence).
- **Icons:** simple line icons drawn for this app (`js/ui/kit.js`).
- The hand notes were written from the clips by us. A deaf signer has not checked them yet.

## What is in the repo

| Folder or file | What it holds |
|---|---|
| `index.html`, `css/`, `js/` | The app: plain ES modules, no build step |
| `js/engine/` | The hand finder, tidying, matching, tips, speak-to-sign, progress ([engine notes](js/engine/README.md)) |
| `js/data/` | Signs, lessons, examples, limits, sentences |
| `clips/` | The 30 clips (re-encoded) |
| `eval/` | Scripts that make the examples and the limits |
| `tests/`, `journeys/` | Unit tests and browser journeys |
| `docs/` | Plan, facts, tester reports |
| `DECISIONS.md`, `FOLLOWUPS.md`, `AUDIT.md`, `AUDIT-r2.md`, `CREDITS.md` | Choices made, known gaps, audits, credits |
| `WALKTHROUGH.md`, `VIDEO.md` | How the code works, and the demo video script |
