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
