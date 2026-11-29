# Decisions

Choices already made, so nobody re-opens them. Newest at the bottom of each part.

## From the plan (docs/PLAN.md, ASSUMPTIONS; Ishaan gave go 28 Nov 2026, 17:54 IST)

1. Entry: DAIS HackED 2026, Junior section, SDG 4 (4.1, "Learning in a language you don't speak").
2. The main user is the hearing person who learns to sign back. "Interpret" is a two-way helper and is never called a
   translator.
3. The name is Sanket (संकेत, "sign").
4. The app is its own git repo at `Projects/sanket/`, later public on Ishaan's GitHub account (not public yet).
5. Recorded examples come from Ishaan and at least 2 more people.
6. Chrome on Android or a laptop is the demo browser. Safari is not promised.
7. AI agents write the code; the README names them and Ishaan can explain every part.

## Build choices (S1 foundation, 28 Nov 2026)

1. **Static site, no build step.** Plain ES modules, relative URLs, works from `python3 -m http.server` and on GitHub
   Pages under a sub-path. Router keyed on `location.hash`.
2. **Clips are re-encoded to H.264.** The ISLRTC source files are HEVC 1920x1080, which Firefox, many Android phones
   and headless Chrome cannot play. `tools/fetch_clips.py` makes 480p H.264 copies (about 1.8 MB for all 30). The
   originals stay out of git (`clips/.src/`). Decided by the head, 28 Nov.
3. **Camera candidates.** The first 12 marked `"check": "camera"` are hello, thank you, please, water, food, yes, no,
   good, bad, one, two, three: one-hand signs and numbers first, as FACTS says. Sorry, help and teacher are two-handed in
   the clips, so they start as watch only even though the target picture listed them. The head sets the final list from
   the S0 measurement; every screen reads the count from `signs.json`.
4. **Both `camera` (true or false) and `check` ("camera" or "watch") are in each row**, to match the plan's contract and
   the brief. `tests/data.test.mjs` checks they agree.
5. **Lesson state lives in the address**, `#/lesson/<id>/<step>`: steps 0 to n-1 watch, n to 2n-1 quick check, 2n done.
   Reload keeps your place; quick-check answers are kept in memory only.
6. **Camera practice contract**: `#/practice/<signId>?next=<encoded address>`. The lesson's "I can't use my camera now"
   skips the camera step and never marks anything wrong.
7. **Lessons open in order.** A lesson opens when the one before it is done. Units after the current one show as one
   locked card listing their words.
8. **Real clips replace the drawn signers** of the target pictures. Thumbnails are a square poster frame of each clip.
9. **The quick check covers the word ISLRTC prints on every clip** (it would give the answer away).
   `tools/find_labels.py` finds the box on each clip's first frame and writes `clips/labels.json`; the player covers it
   with the clip's own background colour, taken from the decoded frame.
10. **Hand notes are ours**, written from 6-frame strips of each clip, and marked "A deaf signer has not checked them
    yet" on every screen that shows them.
11. **Minutes** are the time from the lesson start to "Lesson done", between 1 and 30, added once per run. The daily
    goal is 10 minutes. One finished lesson a day keeps the streak.
12. **Thresholds are `eval/thresholds.mjs`, not `thresholds.py`**, so the leave-one-person-out distance is match.js's own function, not a Python copy that could drift.

## S6-prep: reference examples from the deaf signer's clips (28 Nov 2026)

13. **The camera check has examples today, from one person: the ISLRTC signer.** `node eval/clip_recordings.mjs` runs the hand
    finder (MediaPipe 1.2.3, image mode, installed Chrome) on the 10 fps stills of each camera clip, with the page code
    mirroring `js/engine/landmarks.js` `readHands` exactly (then it imports `normalise` and `vecToPoints` from
    `js/engine/`), and writes `eval/recordings/sanket-recordings-islrtc.json` in the record page's shape (person
    "islrtc"). Method: (a) one hand per frame, the top-scoring one, labelled with the majority label (the finder flips
    Left/Right and sometimes finds a ghost second hand on these clips); (b) the window is the longest run of frames with a
    hand, bridging one missed frame, so rest-pose frames at both ends drop out; (c) 7 takes per sign: a moving sign
    trims 0 to 2 frames off the start and end (at least 60% kept), a still sign takes 60%-of-core slices slid along the
    steadiest half of its window (a still sign's hand moves on arrival, which is not the shape). 84 takes in all.
    `node eval/build_templates.mjs` with no argument now reads every `eval/recordings/sanket-recordings-*.json`.
14. **One-person thresholds, then proper ones.** With one person leave-one-person-out cannot run, so `eval/thresholds.mjs`
    leaves one take out at a time and sets `got = min(max(3 x p90 of the held-out distances, 0.18), 0.6 x the closest
    other sign, 0.3)` and `close = max(1.3 x got, min(2 x got, closest other sign))` (constants SINGLE_SPREAD 3,
    SINGLE_CAP 0.6, SINGLE_MAX 0.3). These limits say how close the ISLRTC signer's own clip is, not how a stranger will
    score: strangers will score worse. As soon as p1 to p3 recording files sit in `eval/recordings/`, the same command
    switches to leave-one-person-out (the old rule) with no flag; `tests/thresholds.test.mjs` covers both.
15. **Real-hands journey.** `sh eval/make_y4m.sh` makes fake-camera files in `eval/cache/y4m/` (ignored by git) from the
    H.264 clips: 640x360 25 fps by default (`640:480` pads to 4:3, `854:480` is the clips' own size). A still sign's file
    keeps its steady hold frozen 1.8 s, like a learner holding the shape. `journeys/camera-real.spec.mjs` launches one
    Chrome per case with `--use-file-for-fake-video-capture` and prints the band for every case to
    `test-results/camera-real-table.txt`. It does not skip or loosen anything: an own-sign case that is not Got it or
    Close fails. `js/engine/` was not changed.
16. **Known gaps, reported not hidden.** Bad: the clip is fast, blurred and the hand is small at the frame edge, so the live
    finder sees too few frames (cannot see) and its reference is noisy. Three: the live pose lands at 0.27 against a close
    limit of 0.21, and Two vs Three is genuinely confusable, so the limit cannot be widened without letting Two pass as
    Three. `normalise()` ignores the image's aspect ratio (x and z in width units, y in height units, passed raw from
    landmarks.js), and the references are 16:9 while a phone webcam is 4:3 or portrait: this needs a real-camera check
    with p1 to p3 before anyone trusts the limits.

## S8 fix lane F3: the matching engine (28 Nov 2026)

17. **Aspect is fixed at the source, x only.** `js/engine/landmarks.js` `readHands` multiplies every x by
    `videoWidth / videoHeight` (head, commit 8404547) and `eval/clip_recordings.mjs` does the same for the reference
    stills (width / height of the image the finder ran on: 16:9). `normalise()` stays aspect-free, so nothing scales
    twice. The ISLRTC recordings, templates and limits were rebuilt from the scaled points.
18. **Moving signs are judged on the wrist path too (AUDIT A1).** Each frame keeps its wrist-centred shape and also
    stores where the wrist is (a 22nd point: wrist x, y and palm size). A moving sign's frame distance is
    `sqrt(shape^2 + (PATH_WEIGHT x wrist gap / path size)^2)`, the path taken from the take's mean wrist position in its
    median palm size, path size = the recording's RMS path, floored at 0.5 palm. PATH_WEIGHT 0.75 from a sweep of 0.5,
    0.75 and 1.0 on the ISLRTC takes: at 0.5 Water reversed and Food held still still read Got it; at 1.0 No could not
    be calibrated (under half its own takes reach Got it inside the 0.3 cap); 0.75 keeps every own take and the 0.6x
    slow take at Got it and puts held-still and reversed at Close or Try again for Hello, Thank you, Please, Water,
    Yes and No. **Food goes to watch only**: its fingers tap the mouth while the wrist stays put (path 0.27 to 0.33
    palm, most of it the hand arriving), so a held hand still reads Got it (0.20 to 0.27 at 0.75, 0.25 at 1.0). The
    limit was not widened or narrowed for it.
19. **Bad and Three go to watch only** (`check: "watch"`, and `camera: false` so `tests/data.test.mjs` holds). Bad: the
    finder cannot see the hand in the clip (decision 16). Three: inseparable from Two (decision 16). The camera count
    follows from `signs.json`: 9 camera signs now.
20. **Uncalibrated signs are not checked (AUDIT A5).** `eval/thresholds.mjs` rounds both limits down, never up, and
    marks a sign uncalibrated when, after the caps, "Got it" is 0 or not below the closest other sign, or under half
    of its own held-out takes reach "Got it". It is written to `js/data/thresholds.json` as
    `{got: null, close: null, uncalibrated: true}`; `match.js` then returns `not-ready` (never the defaults) and
    `js/app.js` shows it as watch only. A sign with no entry at all still uses the stated defaults. The table counts
    use exactly the written numbers. On today's ISLRTC takes no camera sign is uncalibrated.
21. **recognise() drops "again" candidates first (AUDIT A6).** Only signs inside their own range can be best or
    second. One sign inside its range (Got it or Close) is the answer and `sure` (each range sits under its closest
    other sign); two or more use the 1.25x / 0.15 rule; none gives best "again", second null, not sure.
22. **A flipped Left/Right label is put back before the path is read.** The first camera-real run on the new engine
    gave Hello's own clip Try again 0.839: the live hand finder flips the label on single frames, normalise() mirrors
    those frames (shape and wrist x), and resampling then blended them into wrists near the middle of the picture.
    Flipping the wrist x on every 3rd frame of a stored Hello take gave 3.243 (stored 0.088). `oneSide()` in match.js
    mirrors back whole each frame on the take's minority side, before resampling (a left-handed take stays mirrored
    as a whole), and one frame's path gap is capped at `PATH_CAP` = 2 x PATH_WEIGHT. After: every-3rd-frame flip
    scores exactly the stored take (Hello 0.088, Thank you 0.065, Water 0.085); `tests/match.test.mjs` checks the
    flipped score equals the clean one (the old order fails it: 1.288 against 0.051).
23. **References are made the way the app reads hands: VIDEO mode, 25 fps.** The live hand finder runs in VIDEO mode
    (it tracks the hand from frame to frame); S6-prep's references ran IMAGE mode on 10 fps stills, and the two give a
    different hand shape for the same picture. Please's captured live hold sat 0.21 to 0.25 (shape alone) from every
    IMAGE-mode frame, the knuckle row 0.3 palm higher, so its own clip read Try again 0.614 even on its best window.
    `eval/clip_recordings.mjs` now defaults to `--mode video --fps 25` (a fresh finder per clip, the 25 fps stills in
    `eval/cache/frames-25/`, the fake camera's rate); `--mode image --fps 10` remakes the old ones. Scored offline on
    the same captured live frames: Please 0.614 -> Got it 0.216, Hello Got it 0.164 -> 0.166, the Hello clip as Water
    Try again 0.739, the Please clip as Thank you Try again 0.912. Templates grow from 337 KB to 662 KB. The y4m camera
    files were not remade, so the before and after journeys play the same pictures.
24. **A moving sign is scored on the best window of the live take.** A 2 s capture of a 1.3 s sign also holds the hand
    rising before it and dropping after it; the recordings are cut to the sign. `liveWindows()` tries up to 0.3 off
    each end in steps of 0.1, keeping at least half, and the lowest score wins. Captured live Hello: Close 0.371 on
    the whole take, Got it 0.164 on its best window. Every window of a held-still or reversed take is still or
    reversed, so it cannot rescue them (`tests/match.test.mjs`: rise + held still + drop and rise + reversed + drop
    are not Got it; rise + sign + drop is Got it, and fails, Try again 0.614, with the window search off). The
    thresholds are measured with the same windows. Allowing up to half off each end changed nothing for Please, so the
    narrower 0.3 stays.
25. **A second real person (p1, 2026-11-29): the references are cut to the sign, the path weighs less, and only another
    sign caps "Got it".** Ishaan reported that the camera never said Got it. His 20 takes (Hello 6, Thank you 5, Please 5,
    Yes 5, recorded on the record page) scored 0 of 20 Got it against the shipped limits: 0.48 to 1.02 against a Got it
    of 0.30. Three causes, each measured:
    - **The ISLRTC references held the arm rising and dropping.** Decision 24 says "the recordings are cut to the sign";
      they were not. `handWindow()` keeps every frame with a hand, and the signer's hand is in the picture on its way up,
      so each moving reference ran wrist height 2.5 -> -1.1 -> 2.2 palm sizes (Hello). A learner's capture starts after
      the countdown with the hand already up. `eval/rest_pose.mjs` now cuts leading and trailing frames whose wrist sits
      more than 1.0 palm sizes under the middle half's median (at least half the take stays) and was run on
      `eval/recordings/sanket-recordings-islrtc.json` (Hello 36 -> 29 frames, Yes 47 -> 30).
    - **The path outweighed the hand shape.** On shape alone p1's Hello sat 0.20 to 0.27 from ISLRTC; the path added 0.3
      to 0.4 to every take. A 0 / 0.25 / 0.4 / 0.5 / 0.75 sweep moved `PATH_WEIGHT` from 0.75 to 0.4.
    - **The reversed / held cap cannot hold across people.** Hello is a wave and a wave played backwards is a wave: p1's
      own Hello reversed scored as close to ISLRTC as forwards (0.31 against 0.33) at every weight tried. With the cap,
      leave-one-person-out made all 4 signs watch only. `GATE_NEGATIVES = false` in `eval/thresholds.mjs`: reversed and
      held are still scored and shown (`rev/held`, `lowest negative`, and the table says "rev/held NOT kept out"), but
      only the closest other sign caps Got it. This reopens AUDIT-r2 A1 / AUDIT-r3 A1 on purpose: a sign done backwards
      or held still can read Got it. The 7 tests of that rule are skipped with this reason, not passed.
    Result, leave-one-person-out (p1 scored against ISLRTC only, ISLRTC against p1 only): Hello 10 of 12 Got it, 2 Close
    (got 0.51, closest other sign 0.67); Yes 10 of 12 Got it, 2 Close (got 0.469, other sign 0.898). Please and Thank
    you sit 0.467 and 0.516 from each other across people, under their own genuine spread, so calibration marks them
    uncalibrated and the app shows them watch only (they stay planned camera signs: more people's recordings can bring
    them back with the same command). Two people is still not a stranger test (`js/data/results.json` stays null).
