# Sanket (संकेत, "sign")

Sanket is a free web app that teaches Indian Sign Language (ISL) to hearing people: a parent, a sibling, a classmate or a
teacher. You watch real clips signed by deaf signers, take a quick quiz, and then copy the sign in front of your camera.
The camera checks your hand and answers "Got it", "Close" (with one tip) or "Try again". A second screen, Interpret,
turns a typed or spoken sentence into ISL clips. Everything runs in your browser. There is no server, no account, no
payment and no adverts. It was built for DAIS HackED 2026, SDG 4 (Quality education), prompt 4.1 "Learning in a language
you don't speak". It is a learning helper. It is not a translator and not a replacement for a human interpreter.

**Live app:** https://ishaanjayaswal-dotcom.github.io/sanket/ (placeholder until the page is switched on)

**How the code works, part by part:** [WALKTHROUGH.md](WALKTHROUGH.md)

The code this README describes is commit `339d9ad`.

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

`npm test` runs `node --test tests/*.test.mjs`. At commit `339d9ad` the 10 test files run 159 tests: 152 pass, 0 fail
and 7 are skipped. The 7 skipped check that a sign done backwards or held still is kept out of "Got it". That limit
was switched off on purpose (`DECISIONS.md` 25), so they are not passes. The full browser suite in `journeys/` (needs
`npm install` first, then `npm run journeys`): 70 passed, 0 failed, 0 skipped at `339d9ad`.

## What works

- **Learn:** 30 signs (20 words and the numbers 1 to 10) in 6 lessons of 5 signs. Each sign is a real ISLRTC clip with a
  slow button, replay and written hand notes.
- **Quick check:** after the clips, a quiz. The word printed on each clip is covered so it does not give the answer away.
- **Camera check:** 2 of the 30 signs: Hello and Yes. The camera finds 21 points on each hand and compares them with
  stored examples from two people (the ISLRTC signer and one learner, 12 per sign). It answers in three bands. If it
  cannot see your hands it says "I can't see your hands" and does not mark you wrong. Scored by each person against
  only the other person's examples, Hello and Yes each read "Got it" 10 of 12 times and "Close" 2 times. Thank you and
  Please are watch only for now: across two people they could not be told apart from each other. A sign done
  backwards or held still is no longer kept out of "Got it" (`DECISIONS.md` 25).
- **Interpret, you speak and it signs:** type or speak a sentence. It drops small words, puts the question word last and
  plays a clip for each word it has. A word with no clip shows as plain text.
- **Interpret, they sign and it reads:** the camera reads one of the 2 camera signs (Hello, Yes). It writes a word only on a sure
  "Got it". Otherwise it asks "Was it X?" or "Was it X or Y?" and waits for your tap.
- **Dictionary, You page, progress:** search the 30 signs. Your streak and checked signs are saved on your device only.
- **Record page:** records new examples in the browser and downloads them as a file.

## What it does not do

- It does not see your face or body, and both are part of a sign.
- It cannot follow fast two-hand signs where the hands touch or cross.
- It has no letters, because there are no letter clips.
- It checks only 2 of 30 signs: Hello and Yes. Thank you and Please lost the camera check on 29 November 2026: once a
  second person's takes were added, they could not be told apart from each other. Water, Good, One and Two are watch
  only: every example of them so far is one signer (the ISLRTC clip). Bad, Three, Food and No were planned for the camera and moved to watch only, because the
  check could not be trusted for them (No: a limit that keeps No played backwards out read No's own clip "Got it" only
  1 time in 4, `RESULT-F4.md`). The reasons are in [WALKTHROUGH.md](WALKTHROUGH.md).
- It does not read sentences or signs it was not shown.
- A deaf ISL signer has not checked the app, the hand notes or the simple grammar rule yet.
- It does not work offline.
- The independent code audit has 0 open Must findings. Round 3 (`AUDIT-r3.md`, at `cba83d3`) closed A1 (a backwards
  Water read "Got it"), B1 (the hand overlay) and B2 (a "Close" became a word). It left A4 (the "people per sign"
  count) and C1 (the privacy line) open. Both were fixed at `b0725df`, and the check of that fix (`AUDIT-A4C1.md`)
  closed both. The smaller gaps that do not block are listed in `FOLLOWUPS.md`.
- `DECISIONS.md` 25 (29 November 2026) switched off the limit that kept a sign done backwards or held still out of
  "Got it", so the kind of case A1 closed can happen again for Hello and Yes. No audit has looked at that change yet.

## Privacy, in plain words

This is the full version of the privacy line the app shows beside the camera ("Video stays on this device").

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
| Automatic tests | 152 pass, 0 fail, 7 skipped (not passes), 10 files | `npm test`, run at `339d9ad` |
| Whole browser suite | 70 passed, 0 skipped, 0 failed | `npm run journeys`, run at `339d9ad` |
| Leave one person out: each person's takes scored against only the other person's examples (2 camera signs, 2 people) | Hello 10 of 12 "Got it", 2 "Close"; Yes 10 of 12 "Got it", 2 "Close" | `eval/thresholds.json`, `heldOutGot` and `heldOutClose` for hello and yes, `mode` "person" |
| First page load on a phone | 0.16 MB, 18 requests | `docs/qa/T3.md`, measured at `4c590e9` |
| Hand finder download | 10.62 MB | `docs/qa/T3.md`, T3-8, measured at `4c590e9` |
| Camera ready on simulated Fast 3G | 62.9 s | `docs/qa/T3.md`, T3-8, measured at `4c590e9` |
| Stranger signs the 2 camera signs 5 times (target 8 of 10) | **not measured** | `js/data/results.json` |
| Person who recorded examples (target 9 of 10) | **not measured** as that test (see the note below) | `js/data/results.json` |
| Wrong sign on purpose, real people (target 0 of 4) | **not measured** | `js/data/results.json` |
| Speed on a phone (target 15 frames a second) | **not measured** | `js/data/results.json` |
| 10 test sentences for speak to sign | **not run as a table** | `js/data/results.json` |

Read the "10 of 12" with care. There are two people: the ISLRTC signer and Ishaan, 12 takes per sign between them
(`eval/recordings/`). Each person's takes are scored against only the other person's examples, so each number is one
person scored against one other person. A stranger the app never saw is still not measured, and strangers will likely
score worse (`DECISIONS.md`, decision 14). Ishaan's own takes are now among the stored examples, so in the app he scores
higher than this: 5 of 5 on Hello and 5 of 5 on Yes, which proves nothing about strangers. Calibration still scores
every moving take played backwards and held still, but no longer keeps "Got it" under them: Hello is a wave, and
across two people a wave played backwards scored as close as the real thing (`DECISIONS.md` 25).

A fake-camera journey (`journeys/camera-real.spec.mjs`) plays each sign's own clip into the camera, then into the
camera while practising a different sign. In a run at `339d9ad` (`sh eval/make_y4m.sh` first), Hello's and Yes's own clips read "Got it" (0.070 to 0.183) and each read "Try again" when practising the other (1.001 to 1.088), on phone and laptop width: 8 of 8. The camera plays the ISLRTC signer, whose takes are among the examples, so this checks the wiring, not a stranger. Water's own clip read "Close" once in 9 laptop runs (.181 against a "Got it"
limit of .170), because the limit was tightened to keep a backwards Water out (`RESULT-F4.md`). The earlier "9 of 9"
was 9 signs at an older commit and does not apply now.

## The AI tools used

AI tools wrote the code. The hackathon rules allow this if the tools are named. Ishaan Jayaswal, a Grade 9 student,
directed the work, reviewed what came back and made the decisions in `DECISIONS.md`. He can explain every part of the code
([WALKTHROUGH.md](WALKTHROUGH.md)).

| Tool | What it did |
|---|---|
| Claude Opus 5.5 (Anthropic) | The foundation (look, page frame, shared parts, sign list, clip fetch) and the engine fixes |
| Claude Sonnet 5.5 (Anthropic) | The screens, the first version of the engine, the tests and the tester runs |
| GPT 6.2 Sol (OpenAI) | The code audits (`AUDIT.md`, `AUDIT-r2.md`, `AUDIT-r3.md`) |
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
| `DECISIONS.md`, `FOLLOWUPS.md`, `AUDIT.md`, `AUDIT-r2.md`, `AUDIT-r3.md`, `CREDITS.md` | Choices made, known gaps, audits, credits |
| `WALKTHROUGH.md`, `VIDEO.md` | How the code works, and the demo video script |
