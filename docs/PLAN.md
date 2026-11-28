---
title: Sanket, an app to learn and use Indian Sign Language (DAIS HackED 2026)
date: 2026-11-28
status: open
category: hackathon
pinned: false
kind: both
ui_ready: ui-ready.json
diagrams: diagrams/d
page: /Users/ishaanjayaswal/ishaan-os/_share/sanket-plan-2026-11-28/index.html
roots:
  - ~/ishaan-os/Projects/sanket
---

# Sanket plan

**End goal:** a hearing person opens one link on a phone, learns 30 Indian Sign Language signs from real deaf signers'
clips, and the camera tells them if they signed 12 of those correctly. The same app lets them speak a sentence and see it
signed, and reads those 12 signs back as words. It is submitted to DAIS HackED before Sunday 12:00 PM with a video.

**Goal:** build Sanket as a static web app with no server, in one afternoon and evening, honest about what it can do.
**Done when:** on Ishaan's phone the lesson journey (open, watch, camera, quiz, done) finishes with 0 errors, and a person
the app never saw gets "Got it" on 48 of 60 tries across the 12 camera-checked signs.
**Approach:** the browser does everything. MediaPipe finds 21 points per hand, the app compares them with recorded
examples, and GitHub Pages only hands out files. One Opus agent builds the shared parts and one whole lesson end to end,
then four Sonnet lanes fill the rest at the same time.
**Rigor:** standard. Nothing here is a one-way door (no accounts, no money, no stored personal data); the one public step
(S9) waits for Ishaan's named go.

ASSUMPTIONS (correct any now, otherwise I proceed on these):
1. Ishaan enters the Junior section alone or with up to 3 teammates, and the prompt is SDG 4, 4.1 "Learning in a language
   you don't speak".
2. The main user is the hearing person who learns to sign back. "Interpret" is a two-way helper and is never called a
   translator.
3. The name is Sanket (संकेत, "sign"). It is my pick and he can change it with one word.
4. The app lives at `~/ishaan-os/Projects/sanket/` as its own git repo, later public on his GitHub account.
5. At least 2 people besides Ishaan can record sign examples for 15 minutes each this evening.
6. Chrome on Android or a laptop is the demo browser. Safari is not promised.
7. The rules allow AI agents to write the code as long as the team names them and Ishaan can explain every part. S10
   exists for that.

## Four questions (be ambitious)

1. What a top professional would add: a deaf signer's review of the 30 signs and the word-order rule, and a stranger test
   (a person the app never saw). The stranger test is in (S7). The deaf signer review is asked for but not promised in
   24 hours; the app and video say so if it did not happen.
2. The rawest source: the ISLRTC government dictionary clips themselves (20 of 20 word clips and the numbers 1 to 10
   found live), and Deaf people's own words from the 2 pain reports, not summaries of sign-language apps.
3. The methods: hand points from MediaPipe Hand Landmarker 1.2.3, nearest neighbours for still signs, dynamic time
   warping for moving signs, thresholds set from recorded data with one person left out, never typed by hand.
4. The outside check: the stranger test at 48 of 60, the wrong-sign test at 2 of 24 or fewer false "Got it", and the
   phone journey with 0 errors. A separate model family (gpt-6.2-sol) audits the merged build once.

## SIMPLEST ROUTE

- Reuse: MediaPipe's ready hand finder (no model training), the browser's own speech tools, the ISLRTC clips, the 16
  target screens and their CSS already drawn in `plans/dais-hacked-isl-2026-11-28/src/`.
- Smallest version that meets the goal: S1 alone gives one lesson that runs end to end with 30 clips to watch. That is
  already a submittable "learn" app if everything else slips.
- Why more than that: a video-only app already exists (Sign Learn). The camera check is the one thing no ISL app has,
  and it is what the idea score rests on.

## Baseline

Measured on 2026-11-28 before any app code exists.

- `python3 -I plans/dais-hacked-isl-2026-11-28/baseline.py` printed: word clips found 20 of 20, total 19.4 MB; folder
  Numbers: 43 clips; hand finder file HTTP 200, 7.8 MB; MediaPipe package 1.2.3 HTTP 200.
- `python3 -I plans/dais-hacked-isl-2026-11-28/baseline_letters.py` printed 0 of 26 single-letter clips, and number
  clips `Numbers/1_One.mp4` to `Numbers/10_Ten.mp4` present.
- `node skills/ui-design/scripts/ui_probe.mjs plans/dais-hacked-isl-2026-11-28/probe/targets.json` printed
  `UI PROBE PASS` for 32 pictures (16 screens, laptop and phone): 0 must, 22 should.
- App code today: 0 files. Tests today: 0. Camera accuracy today: not measured, nothing to measure.

## Contracts

```json
// js/data/signs.json: one row per sign. Adding a sign = one row + one clip + recorded examples.
{"id": "water", "word": "Water", "hindi": "पानी", "category": "daily", "clip": "clips/water.mp4",
 "hands": 1, "moving": false, "camera": true, "aliases": ["water", "paani"],
 "notes": {"hand": "...", "where": "...", "movement": "...", "face": "..."}, "credit": "ISLRTC"}
```

```json
// js/data/templates.json: recorded examples. Points only, no video, no names.
{"water": [{"person": "p1", "frames": [[[0.0, 0.0, 0.0], "... 21 points per hand, wrist at 0,0,0, palm size 1"]]}]}
```

```json
// localStorage key "sanket.v1": progress on this device only.
{"streak": {"count": 3, "last": "2026-11-28"}, "learned": ["hello", "water"],
 "results": {"water": {"band": "got", "at": "2026-11-28T18:02:00+05:30"}}, "minutes": {"2026-11-28": 12}}
```

```js
// Engine functions. Screens call only these.
normalise(hands)            // -> Float32Array: wrist to 0,0,0, scale by wrist-to-middle-knuckle, mirror left hands
matchStill(vec, signId)     // -> {band: "got" | "close" | "again", dist, worstFinger}
matchMoving(frames, signId) // -> same shape; dynamic time warping over about 30 frames, band width 6
recognise(framesOrVec)      // -> {best, second, sure: boolean} across the camera-checked signs
gloss(sentence)             // -> [{word, signId | null}] meaning words only, question word last
seen(frames)                // -> fraction of frames with hands; under 0.5 means "I can't see your hands"
```

## Ship line

- Must set: the phone lesson journey on a real run; the camera check on the signs that pass S0; "I can't see your hands"
  never marked wrong; no video leaves the device; credits to ISLRTC; the public repo and video (the submission itself).
- Earliest shippable point: after S1 (one lesson end to end, 30 clips to watch).
- Time to ship: about 4 hours after go (S0 and S1 together, then S2 to S6 together, then S7 and S8).
- Time to everything: Sunday 29 November 10:00 AM, with the video recorded, 2 hours before the 12:00 PM deadline.
- Work: 1 Opus 5.5 agent for about 45 minutes, 4 Sonnet 5.5 lanes of 30 to 45 minutes at the same time, 3 Sonnet
  testers and 1 gpt-6.2-sol audit. Ishaan's own time: about 3 hours 10 minutes (30 min test, 40 min recording with 2
  people, 2 h walkthrough and video). Money: 0 rupees. These are estimates at the measured pace of agent lanes.

## Steps

### Step S0: The 30-minute hand tracking test
- **Tag:** Must
- **Builder:** Head
- **Auditor:** none; it is a measurement, and its numbers are re-read by S3.
- **Starts:** At go, at the same time as S1.
- **Files:** `eval/track-test.html` (new), `eval/pick_signs.py` (new), `eval/track-results.json` (new)
- **Change:** A single test page plays each of the 30 clips, turns on the camera, runs the MediaPipe hand finder and
  counts, for each sign, the share of frames where the expected number of hands is found while Ishaan copies the sign
  slowly. It saves one row per sign. The picker script lists the signs at 80 percent or more, one-hand signs and numbers
  first, and writes which 12 get the camera check.
- **Verify:** `python3 -I Projects/sanket/eval/pick_signs.py Projects/sanket/eval/track-results.json`
- **Expect:** 30 rows read; a printed list of up to 12 signs at 80 percent or more. Under 12 passing means the app
  ships with that smaller number and every screen says that number.
- **Undo:** delete the three files; nothing else reads them until S3.

### Step S1: Foundation and one whole lesson
- **Tag:** Must
- **Builder:** Opus 5.5 @ high
- **Auditor:** gpt-6.2-sol @ medium, in the one audit at S7.
- **Starts:** At go.
- **Files:** `index.html` (new), `css/base.css` (new), `css/screens.css` (new), `js/app.js` (new), `js/ui/kit.js` (new),
  `js/data/signs.json` (new), `js/data/lessons.json` (new), `js/engine/progress.js` (new), `js/screens/home.js` (new),
  `js/screens/lesson.js` (new), `tools/fetch_clips.py` (new), `tests/data.test.mjs` (new), `CREDITS.md` (new),
  `DECISIONS.md` (new), `README.md` (new)
- **Change:** Creates the repo and the page frame from the approved pictures: token block, sidebar on a laptop, round
  tab bar on a phone, buttons, cards, chips, the video player with slow and replay, and a small router keyed on the
  address. Writes the sign list with all 30 rows and the lesson list, downloads the 30 clips with their credit, and
  builds the Learn path plus one lesson (watch, quiz, done) end to end so later lanes only add screens. Progress saves
  to the browser. Starts the decision log with the choices already made.
- **Verify:** `node --test Projects/sanket/tests/` and `python3 -I Projects/sanket/tools/fetch_clips.py --check`
- **Expect:** tests 0 failed; "30 of 30 clips on disk", total under 30 MB; `index.html` opens the Learn path from a
  local file server with 0 console errors.
- **Undo:** delete `Projects/sanket/`; nothing outside it changes.

### Step S2: Learn screens
- **Tag:** Must
- **Builder:** Sonnet 5.5 @ high
- **Auditor:** gpt-6.2-sol @ medium at S7.
- **Starts:** When S1 lands; runs with S3, S4, S5 and S6.
- **Files:** `js/screens/quiz.js` (new), `js/screens/complete.js` (new), `js/data/lessons.json` (new),
  `tests/progress.test.mjs` (new), `journeys/lesson.spec.mjs` (new)
- **Change:** Fills every lesson in the path (6 lessons of 5 signs), the quiz with four word tiles and Hindi under each
  word, the lesson-done screen with the week dots and the three facts, and the streak rule (one lesson on a calendar
  day keeps it). Adds the real-user journey that opens the app, finishes a lesson and reopens to see progress kept.
- **Verify:** `node --test Projects/sanket/tests/progress.test.mjs` and `npx playwright test Projects/sanket/journeys/lesson.spec.mjs`
- **Expect:** 0 failed; the journey passes at 390 and 1440 wide with 0 page errors.
- **Undo:** `git revert` the lane's merge commit.

### Step S3: Camera check engine and practice screen
- **Tag:** Must
- **Builder:** Sonnet 5.5 @ high
- **Auditor:** gpt-6.2-sol @ medium at S7 (this is the riskiest code; the audit reads it first).
- **Starts:** When S1 lands; reads S0's list of 12 signs.
- **Files:** `js/engine/landmarks.js` (new), `js/engine/normalise.js` (new), `js/engine/match.js` (new),
  `js/engine/dtw.js` (new), `js/engine/tips.js` (new), `js/screens/practice.js` (new), `js/screens/record.js` (new),
  `tests/match.test.mjs` (new), `tests/fixtures/points.json` (new)
- **Change:** Loads the hand finder in the browser, tidies the 21 points per hand (wrist to the centre, scaled by palm
  size, left hands mirrored), compares a still sign with its recorded examples by nearest neighbours and a moving sign
  by dynamic time warping, and turns the distance into three bands. For "Close" it names the finger furthest from the
  example. Under half the frames with hands gives "I can't see your hands", never "Try again". Adds the record-examples
  page that S6 uses.
- **Verify:** `node --test Projects/sanket/tests/match.test.mjs`
- **Expect:** 0 failed across at least 12 cases: same points give "got", a mirrored left hand gives "got", a scaled
  hand gives "got", a different sign gives "again", no hands gives the cannot-see state, a slower moving sign still
  matches.
- **Undo:** `git revert` the lane's merge commit; the lesson falls back to watch and quiz.

### Step S4: Interpret, both directions
- **Tag:** Should
- **Builder:** Sonnet 5.5 @ high
- **Auditor:** gpt-6.2-sol @ medium at S7.
- **Starts:** When S1 lands; the sign-to-word half merges after S3.
- **Files:** `js/engine/gloss.js` (new), `js/engine/speech.js` (new), `js/screens/interpret.js` (new),
  `js/screens/speak.js` (new), `js/screens/facetoface.js` (new), `js/data/sentences.json` (new),
  `tests/gloss.test.mjs` (new)
- **Change:** "You speak, it signs": typed or spoken words (Chrome speech, typing always there) are cut to meaning
  words, the question word moves last, and each word plays its clip; a word with no clip shows as written text with
  "no sign for this word yet". "They sign, it reads": the engine's best match shows as a large word and can be spoken;
  two close signs ask "Was it Water or Help?"; no match says so. Adds the face-to-face split view.
- **Verify:** `node --test Projects/sanket/tests/gloss.test.mjs`
- **Expect:** 10 of 10 test sentences give the expected word list in order, including "Where is your book?" giving
  YOUR, BOOK, WHERE with BOOK and YOUR shown as text when they have no clip.
- **Undo:** `git revert` the lane's merge commit; the Interpret tab hides when its screens are absent.

### Step S5: Dictionary, sign page, You, the camera check page
- **Tag:** Should
- **Builder:** Sonnet 5.5 @ high
- **Auditor:** gpt-6.2-sol @ medium at S7.
- **Starts:** When S1 lands.
- **Files:** `js/screens/dictionary.js` (new), `js/screens/sign.js` (new), `js/screens/you.js` (new),
  `js/screens/limits.js` (new), `journeys/dictionary.spec.mjs` (new)
- **Change:** Search and category chips over the 30 signs, each marked camera-checked or watch only; a missing word
  points to the 10,000-sign ISLRTC dictionary; a page per sign with the clip, facts and hand notes; the You page with
  the streak, signs learned and practise-again list; and the plain page that says how the camera check works, what it
  cannot do, and the test table filled only from real runs.
- **Verify:** `npx playwright test Projects/sanket/journeys/dictionary.spec.mjs`
- **Expect:** 0 failed: search "water" shows 1 sign, search "zebra" shows the missing-word state, 30 signs listed.
- **Undo:** `git revert` the lane's merge commit.

### Step S6: Record the examples and set the bands
- **Tag:** Must
- **Builder:** Head, with Ishaan and 2 people signing
- **Auditor:** none; S7's stranger test is the check on it.
- **Starts:** When S3's record page lands (about 45 minutes after go).
- **Files:** `js/data/templates.json` (new), `eval/thresholds.py` (new), `eval/thresholds.json` (new)
- **Change:** Ishaan and at least 2 other people each sign the 12 camera-checked signs 5 times on the record page,
  which saves hand points only (no video, no names, people are p1, p2, p3). The thresholds script leaves one person out
  in turn, measures the distances, and sets the "Got it" and "Close" limits per sign from those numbers so nobody types
  a limit by hand.
- **Verify:** `python3 -I Projects/sanket/eval/thresholds.py Projects/sanket/js/data/templates.json`
- **Expect:** 180 recordings read (12 signs x 5 x 3 people); a table of leave-one-person-out results with the count
  of "Got it" per sign; 12 rows written to `eval/thresholds.json`.
- **Undo:** restore the previous `templates.json` from git; the camera check then says "not ready for this sign".

### Step S7: Tests, the stranger test and one audit
- **Tag:** Must
- **Builder:** Sonnet 5.5 @ high (3 testers at the same time), then gpt-6.2-sol @ medium (one audit)
- **Auditor:** gpt-6.2-sol @ medium; a different family from the builders.
- **Starts:** When S2 to S6 are merged.
- **Files:** `journeys/learn.spec.mjs` (new), `journeys/interpret.spec.mjs` (new), `eval/stranger.html` (new),
  `eval/results.json` (new), `AUDIT.md` (new)
- **Change:** Testers use the app as a new learner on a phone-width browser and a laptop: whole journeys, a dark room,
  hands out of view, the wrong sign on purpose, a sentence with unknown words, the microphone refused. One person who
  recorded nothing signs each of the 12 signs 5 times and the page logs the bands. The audit reads the merged code and
  the results and lists findings as Must, Should or Nice. Real numbers replace "Not run yet" on the camera check page.
- **Verify:** `npx playwright test Projects/sanket/journeys/` and `python3 -I Projects/sanket/eval/report.py Projects/sanket/eval/results.json`
- **Expect:** journeys 0 failed; stranger 48 of 60 or more; same person 54 of 60 or more; wrong sign 2 of 24 or fewer
  marked "Got it"; 15 frames a second or more on Ishaan's phone; first load under 12 MB before clips. A number that is
  missed is reported as missed and shown in the app as it is.
- **Undo:** tests and results are new files; delete them.

### Step S8: Fix the audit's Must findings
- **Tag:** Must
- **Builder:** Sonnet 5.5 @ high
- **Auditor:** Head reruns S7's commands; a second audit only if a fix changes the engine.
- **Starts:** When S7's audit lands.
- **Files:** `Projects/sanket/AUDIT.md` (new), `Projects/sanket/DECISIONS.md` (new)
- **Change:** Fixes every finding the audit marks Must, in at most 3 rounds, and writes each Should and Nice it leaves
  open into the decision log as a named limit. A sign that misses its number moves to watch only and the count on every
  screen changes with it, because the screens read the count from the sign list.
- **Verify:** `npx playwright test Projects/sanket/journeys/` and `node --test Projects/sanket/tests/`
- **Expect:** 0 failed; 0 open Must findings in `AUDIT.md`.
- **Undo:** `git revert` each fix commit.

### Step S9: Public repo and the live link
- **Tag:** Must
- **Builder:** Head, only after Ishaan's named go
- **Auditor:** Head opens the live link on a phone and reruns one journey against it.
- **Starts:** When S8 passes and Ishaan says the words for this step.
- **Files:** `Projects/sanket/README.md` (new), `Projects/sanket/CREDITS.md` (new), `Projects/sanket/.nojekyll` (new)
- **Change:** Makes the repo public on Ishaan's GitHub account and turns on GitHub Pages for it. This reaches outside
  his machines, so it is hard stop 3 and 4 and waits for a message from him that names the repo and the Pages deploy.
  The README says what the app does, what it does not do, which AI tools wrote which parts, and credits ISLRTC.
- **Verify:** `curl -s -o /dev/null -w "%{http_code} %{size_download}" https://<his-user>.github.io/sanket/`
- **Expect:** 200 and a size above 1000 bytes; the lesson journey passes against the live address with 0 errors.
- **Undo:** turn Pages off and make the repo private again (two settings, under 1 minute).

### Step S10: Ishaan learns the code and records the video
- **Tag:** Must
- **Builder:** Head writes the walkthrough; Ishaan records
- **Auditor:** none; the judges are the check.
- **Starts:** Sunday morning, after S9.
- **Files:** `Projects/sanket/WALKTHROUGH.md` (new), `Projects/sanket/VIDEO.md` (new)
- **Change:** A plain walkthrough of the 6 engine functions with one question each that Ishaan answers aloud, so he can
  explain every part as the rules require. A 2 to 5 minute video outline: the problem in 20 seconds with the 2 real
  numbers, the app on his phone, the camera check passing and failing, the limits said plainly, the test numbers, what
  comes next. He records it himself.
- **Verify:** `ffprobe -v error -show_entries format=duration -of csv=p=0 sanket-video.mp4`
- **Expect:** a duration between 120 and 300 seconds; the form submitted before Sunday 12:00 PM.
- **Undo:** re-record; the form allows it until the deadline.

## How we know (outside checks)

1. Stranger test: a person the app never saw signs the 12 signs 5 times each; 48 of 60 "Got it" or more.
2. Same-person test: 54 of 60 or more.
3. Wrong sign on purpose: 2 of 24 or fewer marked "Got it".
4. Hands out of view or a dark room: "I can't see your hands" in 10 of 10 tries, "Try again" in 0.
5. Speak-to-sign: 10 of 10 test sentences play the right clips in order.
6. Speed on Ishaan's phone: 15 frames a second or more.
7. First load under 12 MB before clips.
8. The phone lesson journey finishes with 0 errors on the live link.
9. One audit by gpt-6.2-sol: 0 open Must findings at ship.

## Risks

1. Two-hand signs lose tracking when hands touch. Mitigation: S0 measures all 30 signs first; under 80 percent of
   frames means watch only, and the app shows the real number of camera-checked signs.
2. Recorded examples from 3 people do not fit a stranger. Mitigation: thresholds come from leave-one-person-out
   numbers, the stranger test is run before the video, and a sign that misses moves to watch only.
3. The clips come from a third party's public copy of the ISLRTC dictionary. Mitigation: credit ISLRTC and data.gov.in
   in the app, repo and video; ISLRTC's FAQ question 23 allows teaching and ISL technology use with credit and no sale;
   the clips are copied into the repo so the demo does not depend on that copy staying up.
4. Speech-to-text needs Chrome and internet. Mitigation: typing is always on the screen and is the demo's default.
5. No deaf ISL signer has checked the signs or the word-order rule. Mitigation: the app labels the rule as simple, the
   video says whether a review happened, and a review request goes out only with Ishaan's go.
6. The rules ask that no real people's personal data is collected. Mitigation: only hand points are saved, with no
   video and no names; progress stays in the browser; nothing is uploaded.
7. Judges may ask who built it. Mitigation: the README names every AI tool and what it wrote, the decision log shows
   the choices, and S10 makes sure Ishaan can explain each engine function.

## Not doing

- A full sign-to-text translator: not buildable in the time, and Deaf people reject the claim.
- Letters and fingerspelling: 0 of 26 letter clips exist in the public copy.
- Reading the face or body: the hand finder sees hands only; the app says so.
- Accounts, a server, a database: nothing needs them, and they add personal data.
- Dark theme, Hindi interface, a 3D avatar, training a model on a big dataset: named under Later.

## Later

- Letters and names: when a deaf signer records the 26 letters.
- More camera-checked signs: each needs 1 clip, 15 recordings and 1 row.
- Face and body: MediaPipe Holistic, once the hands-only check has real numbers.
- A deaf signer as reviewer and co-designer, and regional signs as second ways to sign.
