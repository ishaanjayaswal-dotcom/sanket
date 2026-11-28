# Engine (js/engine)

Plain ES modules, no dependencies. Everything but `landmarks.js` also runs under `node --test`.
Screens import from these files only; nothing here imports `js/data` (the screen loads the JSON and passes it in).

## The context (ctx)

Matching needs three things, passed as the last argument `ctx`, or set once with `configure(ctx)` from `match.js`:

- `templates`: `js/data/templates.json`, `{signId: [{person, frames: [[ [x,y,z] x21 (or x42/x43 for two hands) ]]}]}`
- `thresholds`: `eval/thresholds.json` copy, `{signId: {got, close}}`, distances in palm sizes (`got <= close`)
- `signs`: rows of `js/data/signs.json` (needs `id`, `moving`, `camera`; optional but recommended)

## A frame, a vec

- **raw hands** (what `landmarks.js` gives): `[{label: "Left"|"Right", points: [[x,y,z] x21]}]`, 0 to 2 hands.
- **vec**: `Float32Array(129)`: hand A (63 numbers), hand B (63), where B's wrist is from A's wrist (3). Zeros = no hand.
- Any function below that takes a "frame" accepts raw hands, a vec, a stored template frame or `null`.
  A sequence is an array of frames.

## normalise.js

- `normalise(hands) -> Float32Array(129)`. Wrist to 0,0,0, scaled so wrist-to-middle-knuckle = 1, hands labelled "Left" mirrored.
- `toVec(frame) -> Float32Array(129)` (any frame to a vec). `vecToPoints(vec) -> [[x,y,z]...]` (21, 42 or 43 points, 4 decimals; this is what the record page stores in `templates.json`).
- `handCount(vec) -> 0|1|2`. `vecDistance(a, b, len = 129) -> number`: root-mean-square point distance in palm sizes (`len` 63 = hand A only).

## match.js

- `seen(frames, need = 1) -> 0..1`. Share of frames holding at least `need` hands. Under 0.5 means "I can't see your hands".
- `matchStill(vecOrFrames, signId, ctx) -> result`. One vec, or a sequence (then the median frame counts). Nearest recordings by their best frame, mean of the 3 nearest.
- `matchMoving(frames, signId, ctx) -> result`. Resamples to 30 frames, dynamic time warping with band 6, mean of the 3 nearest recordings.
- `result` is one of (check `state` first):
  - `{state: "ok", band: "got"|"close"|"again", dist, worstFinger, worstHand, tip, defaults}`: `worstFinger` (`"thumb"|"index"|"middle"|"ring"|"pinky"`) and `tip` ("Bend your index finger more") are set only when `band` is `"close"`, else `null`. `defaults: true` means that sign had no thresholds and `DEFAULT_THRESHOLDS` were used.
  - `{state: "cannot-see", seen}`: under half the frames show the hands the sign needs. Say "I can't see your hands". Never show "Try again".
  - `{state: "not-ready"}`: no recorded examples for that sign. Say "not ready for this sign".
- `recognise(vecOrFrames, ctx) -> {state, best, second, sure}`. Scores every `camera` sign that has examples (a single vec skips moving signs). `best` and `second` are `{signId, dist, ratio, band}` or `null` (`ratio` = dist / that sign's `got`; lower wins; a `close` best also has `worstFinger`, `tip`). `sure` is true when `best.band` is not `"again"` and `second` is clearly worse. When `sure` is false and `best.band` is not `"again"`, ask "Was it A or B?" from `best` and `second`; when `best.band` is `"again"`, say "I don't know this sign yet". `state` is `"ok"`, `"cannot-see"` or `"not-ready"` (then `best` and `second` are `null`).
- `configure(ctx)`, `bandFor(dist, {got, close})`, constants `DEFAULT_THRESHOLDS` (`got` 0.18, `close` 0.35), `MIN_SEEN`, `K_NEAREST`.

## dtw.js, tips.js

- `dtw(a, b, {band = 6, len = 129}) -> {cost, path}`: `a`, `b` arrays of vecs; `cost` mean frame distance along the cheapest path (`Infinity` if the band leaves no path). `resample(seq, n = 30) -> vecs`.
- `worstFinger(live, example) -> {hand, finger, error, text}`; `fingerErrors(live, example) -> [{hand, finger, error}]`; `tipText(live, example, {hand, finger}) -> string`.

## gloss.js

- `gloss(sentence, signs) -> [{word, signId | null, text}]`. `signs` = rows of `signs.json` (`id`, `word`, `clip`, `aliases`). Drops filler words (is, the, and ...), keeps order, moves question words last ("Where is your book?" -> YOUR, BOOK, WHERE).
- `word` is the gloss in capitals; `signId` is `null` when the sign list has no sign with a clip for it (show `text` as written words, "no sign for this word yet"); `text` is the words as typed.

## speech.js

- `listenSupported() -> boolean`; `createListener({lang = "en-IN", onText(text, isFinal), onEnd(), onError(code)}) -> {start(), stop()} | null`. `null` means no speech to text in this browser: show typing only.
- `speakSupported() -> boolean`; `speak(text, {lang}) -> boolean` reads text aloud, `false` when the browser cannot.

## landmarks.js (browser only)

- `start(videoEl, onFrame(hands, {t, fps})) -> Promise<{delegate: "GPU"|"CPU"}>`. Opens the front camera if `videoEl` has no `srcObject`, loads the model once (GPU, falls back to CPU), calls `onFrame` for each new video frame. Rejects with an Error whose `.code` is `"camera-denied"`, `"camera-missing"`, `"camera-failed"` or `"model-failed"`.
- `stop()`: stops the loop and turns the camera off if `start` opened it. `ready() -> Promise`: load the model early. `config`: change the URLs before the first `start`.
- To record an example: collect `onFrame` hands, then store `frames.map((h) => vecToPoints(normalise(h)))` under `{person, frames}`. A still sign is 1 frame; a moving sign about 30 frames spread over the movement.
