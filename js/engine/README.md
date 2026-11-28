# Engine (js/engine)

Plain ES modules, no dependencies. Everything but `landmarks.js` also runs under `node --test`.
Screens import from these files only; nothing here imports `js/data` (the screen loads the JSON and passes it in).

## The context (ctx)

Matching needs three things, passed as the last argument `ctx`, or set once with `configure(ctx)` from `match.js`:

- `templates`: `js/data/templates.json`, `{signId: [{person, frames: [[ [x,y,z] x22 (or x44 for two hands) ]]}]}`
- `thresholds`: `js/data/thresholds.json` (written by `eval/thresholds.mjs`), `{signId: {got, close}}`, distances in palm
  sizes (`got <= close`), or `{got: null, close: null, uncalibrated: true}` for a sign calibration could not tell apart
  from another sign. The numbers are used exactly as written.
- `signs`: rows of `js/data/signs.json` (needs `id`, `moving`, `camera`; optional but recommended)

## A frame, a vec

- **raw hands** (what `landmarks.js` gives): `[{label: "Left"|"Right", points: [[x,y,z] x21]}]`, 0 to 2 hands.
  **Aspect is fixed at the source, not here**: MediaPipe gives x as a share of the picture's width and y of its height,
  so `landmarks.js` `readHands` multiplies every x by `video.videoWidth / video.videoHeight` (and
  `eval/clip_recordings.mjs` does the same for the reference stills, 16:9). Points then reach `normalise` in true
  proportions whether the camera is 16:9, 4:3 or portrait. `normalise` must never scale by aspect again.
- **vec**: `Float32Array(132)`: hand A (63 numbers), hand B (63), where B's wrist is from A's wrist (3), then where hand
  A is in the picture (3: wrist x, wrist y, palm size; x mirrored for a "Left" hand). Zeros = no hand.
  The first 129 numbers are the hand shape (`SHAPE_LEN`); the last 3 (`POS`) are used only for the path of a moving sign.
- Any function below that takes a "frame" accepts raw hands, a vec, a stored template frame or `null`.
  A sequence is an array of frames.

## normalise.js

- `normalise(hands) -> Float32Array(132)`. Wrist to 0,0,0, scaled so wrist-to-middle-knuckle = 1, hands labelled "Left" mirrored; position numbers as above.
- `toVec(frame) -> Float32Array(132)` (any frame to a vec). `vecToPoints(vec) -> [[x,y,z]...]` (22 or 44 points, 4 decimals: the hand points plus one last point holding the position; this is what the record page stores in `templates.json`). Old stored frames of 21/42/43 points still read; they carry no position, so a moving sign made from them is judged on shape only.
- `handCount(vec) -> 0|1|2`. `vecDistance(a, b, len = 129) -> number`: root-mean-square point distance in palm sizes (`len` 63 = hand A only). It never includes the position.
- Constants `HAND_LEN` 63, `SHAPE_LEN` 129, `POS` 129, `VEC_LEN` 132.

## match.js

- `seen(frames, need = 1) -> 0..1`. Share of frames holding at least `need` hands. Under 0.5 means "I can't see your hands".
- `matchStill(vecOrFrames, signId, ctx) -> result`. One vec, or a sequence (then the median frame counts). Nearest recordings by their best frame, mean of the 3 nearest.
- `matchMoving(frames, signId, ctx) -> result`. Resamples to 30 frames, dynamic time warping with band 6, mean of the 3 nearest recordings.
  A moving sign is judged on the hand shape **and the path of the wrist** (`withPath`, `motionDistance`): each side's
  wrist positions are taken from that take's mean wrist position, in its median palm size, and a frame pair costs
  `sqrt(shape^2 + (PATH_WEIGHT x wrist gap / the recording's path size)^2)`, path size = root mean square of the
  recording's path, at least `PATH_FLOOR` (0.5 palm). `PATH_WEIGHT` is 0.75 and one frame's path gap is capped at
  `PATH_CAP` (2 x `PATH_WEIGHT`), so one bad frame cannot swamp the take. Before resampling, `oneSide(vecs)` mirrors
  back whole any frame whose "Left"/"Right" label differs from the take's majority (the live hand finder flips the
  label on single frames, which mirrors the shape and throws the wrist across the picture). The live take is scored on
  its best window (`liveWindows`: up to `TRIM_MAX` 0.3 off each end in steps of `TRIM_STEP` 0.1, keeping at least
  `KEEP_MIN` 0.5), because a 2 s capture also holds the hand rising before the sign and dropping after it, while the
  recordings are cut to the sign. So a hand held still, or moving the
  other way, is not "Got it"; the same movement slower, smaller in the picture or elsewhere in it still is. A "close"
  where most of the gap is the path gets the tip `PATH_TIP` ("Move your hand along the path in the clip").
- `result` is one of (check `state` first):
  - `{state: "ok", band: "got"|"close"|"again", dist, worstFinger, worstHand, tip, defaults}`: `worstFinger` (`"thumb"|"index"|"middle"|"ring"|"pinky"`) and `tip` ("Bend your index finger more") are set only when `band` is `"close"`, else `null`. `defaults: true` means that sign had no entry in thresholds and `DEFAULT_THRESHOLDS` were used.
  - `{state: "cannot-see", seen}`: under half the frames show the hands the sign needs. Say "I can't see your hands". Never show "Try again".
  - `{state: "not-ready"}`: no recorded examples for that sign. `{state: "not-ready", uncalibrated: true}`: its thresholds entry is uncalibrated or unusable (`got` not a number above 0, or `close < got`); it is never checked on the defaults. Say "not ready for this sign".
- `recognise(vecOrFrames, ctx) -> {state, best, second, sure}`. Scores every `camera` sign that has examples and usable limits (a single vec skips moving signs). `best` and `second` are `{signId, dist, ratio, band}` or `null` (`ratio` = dist / that sign's `got`; lower wins; a `close` best also has `worstFinger`, `tip`). Signs whose band is `"again"` are dropped **before** best and second are picked, so an "again" sign never hides one inside its range:
  - two or more inside their range: the two lowest ratios; `sure` when `second.ratio >= 1.25 x best.ratio` and at least 0.15 behind. Not sure: ask "Was it A or B?".
  - exactly one inside its range (`got` or `close`): it is `best`, `second` is `null`, `sure` is `true` (each sign's range sits under its closest other sign, so there is nothing to ask about).
  - none: `best` is the lowest-ratio sign with band `"again"`, `second` is `null`, `sure` is `false`: say "I don't know this sign yet".
  - `state` is `"ok"`, `"cannot-see"` or `"not-ready"` (then `best` and `second` are `null`).
- `configure(ctx)`, `bandFor(dist, {got, close})` (`dist <= got` is "got": the written number is the boundary), `withPath(vecs)`, `oneSide(vecs)`, `liveWindows(n)`, `motionDistance(a, b, len, size)`, constants `DEFAULT_THRESHOLDS` (`got` 0.18, `close` 0.35), `MIN_SEEN`, `K_NEAREST`, `PATH_WEIGHT`, `PATH_FLOOR`, `PATH_CAP`, `PATH_TIP`, `TRIM_STEP`, `TRIM_MAX`, `KEEP_MIN`.

## dtw.js, tips.js

- `dtw(a, b, {band = 6, len = 129, dist = vecDistance}) -> {cost, path}`: `a`, `b` arrays of vecs; `cost` mean frame distance along the cheapest path (`Infinity` if the band leaves no path); `dist(x, y, len)` is the frame distance (match.js passes `motionDistance` for moving signs). `resample(seq, n = 30) -> vecs`.
- `worstFinger(live, example) -> {hand, finger, error, text}`; `fingerErrors(live, example) -> [{hand, finger, error}]`; `tipText(live, example, {hand, finger}) -> string`.

## gloss.js

- `gloss(sentence, signs) -> [{word, signId | null, text}]`. `signs` = rows of `signs.json` (`id`, `word`, `clip`, `aliases`). Drops filler words (is, the, and ...), keeps order, moves question words last ("Where is your book?" -> YOUR, BOOK, WHERE).
- `word` is the gloss in capitals; `signId` is `null` when the sign list has no sign with a clip for it (show `text` as written words, "no sign for this word yet"); `text` is the words as typed.

## speech.js

- `listenSupported() -> boolean`; `createListener({lang = "en-IN", onText(text, isFinal), onEnd(), onError(code)}) -> {start(), stop()} | null`. `null` means no speech to text in this browser: show typing only.
- `speakSupported() -> boolean`; `speak(text, {lang}) -> boolean` reads text aloud, `false` when the browser cannot.

## landmarks.js (browser only)

- `start(videoEl, onFrame(hands, {t, fps})) -> Promise<{delegate: "GPU"|"CPU"}>`. Opens the front camera if `videoEl` has no `srcObject`, loads the model once (GPU, falls back to CPU), calls `onFrame` for each new video frame. Rejects with an Error whose `.code` is `"camera-denied"`, `"camera-missing"`, `"camera-failed"` or `"model-failed"`. The hands it gives already have x scaled by the video's width / height (see "A frame, a vec").
- `stop()`: stops the loop and turns the camera off if `start` opened it. `ready() -> Promise`: load the model early. `config`: change the URLs before the first `start`.
- To record an example: collect `onFrame` hands, then store `frames.map((h) => vecToPoints(normalise(h)))` under `{person, frames}`. A still sign is 1 frame; a moving sign about 30 frames spread over the movement.
