// The hand finder: MediaPipe Tasks Vision 1.2.3 Hand Landmarker, running inside the browser.
// Browser only (needs a camera, WebAssembly and the network for the first load); not unit tested.
// The video never leaves the device: frames go to the model in this page and nowhere else.
//
//   const info = await start(videoEl, (hands, meta) => { ... });   // starts the camera when videoEl has none
//   stop();                                                        // stops the loop and any camera we opened
//
// hands: [] | [hand] | [hand, hand]; hand = {label: "Left"|"Right", score, points: [[x,y,z] x21]}.
// This is exactly what normalise() takes. meta = {t: ms timestamp, fps: frames per second over the last second}.

const VERSION = '1.2.3';
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;

// Change before the first start() to host the files yourself (for example a copy of the .task in the repo).
export const config = {
  bundleUrl: `${CDN}/vision_bundle.mjs`,
  wasmUrl: `${CDN}/wasm`,
  modelUrl: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  numHands: 2,
  minDetect: 0.5,
  minPresence: 0.5,
  minTrack: 0.5,
};

let landmarker = null;
let delegateUsed = null;
let loading = null;
let running = false;
let timer = null;
let videoEl = null;
let ownedStream = null;
let handler = null;
let lastVideoTime = -1;
let lastStamp = 0;
const stamps = [];

function fail(code, message, cause) {
  const e = new Error(message);
  e.code = code; // "camera-denied" | "camera-missing" | "camera-failed" | "model-failed" | "cancelled"
  if (cause) e.cause = cause;
  return e;
}

// MediaPipe tasks-vision 1.2.3 posts usage statistics (task name, timings) to Google every 60 s through fetch, with
// no option to turn it off (class Nh / xh in vision_bundle.mjs). Sanket promises that nothing about the learner
// leaves the device, so that one address is answered locally with an empty 204 and never reaches the network.
const BLOCKED_HOSTS = ['odml.pa.googleapis.com'];
let fetchGuarded = false;
export function guardFetch(win = globalThis) {
  if (fetchGuarded || typeof win.fetch !== 'function') return;
  const real = win.fetch.bind(win);
  win.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : (input && input.url) || String(input);
    try {
      if (BLOCKED_HOSTS.includes(new URL(url, 'https://x/').hostname)) return Promise.resolve(new Response(null, { status: 204 }));
    } catch { /* not a URL: let it through */ }
    return real(input, init);
  };
  fetchGuarded = true;
}

async function load() {
  if (landmarker) return landmarker;
  if (loading) return loading;
  loading = (async () => {
    try {
      guardFetch();
      const vision = await import(/* @vite-ignore */ config.bundleUrl);
      const files = await vision.FilesetResolver.forVisionTasks(config.wasmUrl);
      let lastError = null;
      for (const delegate of ['GPU', 'CPU']) {
        try {
          landmarker = await vision.HandLandmarker.createFromOptions(files, {
            baseOptions: { modelAssetPath: config.modelUrl, delegate },
            runningMode: 'VIDEO',
            numHands: config.numHands,
            minHandDetectionConfidence: config.minDetect,
            minHandPresenceConfidence: config.minPresence,
            minTrackingConfidence: config.minTrack,
          });
          delegateUsed = delegate;
          return landmarker;
        } catch (err) {
          lastError = err;
        }
      }
      throw lastError || new Error('no delegate worked');
    } catch (err) {
      throw fail('model-failed', 'The hand finder could not load', err);
    } finally {
      loading = null;
    }
  })();
  return loading;
}

// Ask for the camera. Local: nothing is stored here, so a start that was replaced can still stop its own stream.
async function acquireCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw fail('camera-missing', 'This browser has no camera access');
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    });
  } catch (err) {
    const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
    const missing = err && (err.name === 'NotFoundError' || err.name === 'OverconstrainedError');
    throw fail(denied ? 'camera-denied' : missing ? 'camera-missing' : 'camera-failed', 'The camera could not be opened', err);
  }
}

const stoppedStreams = new WeakSet(); // a stream is stopped once, however many owners try to release it

function stopTracks(stream) {
  if (!stream || stoppedStreams.has(stream)) return;
  stoppedStreams.add(stream);
  for (const t of stream.getTracks()) {
    try { t.stop(); } catch (err) { /* already ended */ }
  }
}

// release(stream, el): stop one stream and take it off the video, but only if the video still shows that stream.
function release(stream, el) {
  stopTracks(stream);
  if (ownedStream === stream) ownedStream = null;
  if (el && el.srcObject === stream) el.srcObject = null;
}

// MediaPipe's x and y are fractions of the image width and height, so a 4:3 phone camera and a 16:9 clip squash a
// hand differently. x is multiplied by width/height here, at the source, so every point is in true proportions
// (y unchanged). The reference examples (eval/clip_recordings.mjs) apply the same scaling to their source frames.
function readHands(result, aspect = 1) {
  const lm = (result && result.landmarks) || [];
  const hd = (result && (result.handedness || result.handednesses)) || [];
  const hands = [];
  for (let i = 0; i < lm.length; i++) {
    const cat = hd[i] && hd[i][0];
    hands.push({
      label: cat && (cat.categoryName === 'Left' || cat.categoryName === 'Right') ? cat.categoryName : null,
      score: cat ? cat.score : null,
      points: lm[i].map((p) => [p.x * aspect, p.y, p.z]),
    });
  }
  return hands;
}

function tick() {
  if (!running) return;
  const v = videoEl;
  if (v && v.readyState >= 2 && v.currentTime !== lastVideoTime && v.videoWidth > 0) {
    lastVideoTime = v.currentTime;
    // MediaPipe needs timestamps that only go up
    const now = Math.max(Math.round(performance.now()), lastStamp + 1);
    lastStamp = now;
    let hands = [];
    try {
      hands = readHands(landmarker.detectForVideo(v, now), v.videoWidth / v.videoHeight);
    } catch (err) {
      hands = [];
    }
    stamps.push(now);
    while (stamps.length && now - stamps[0] > 1000) stamps.shift();
    if (handler) handler(hands, { t: now, fps: stamps.length });
  }
  schedule();
}

function schedule() {
  if (!running) return;
  if (videoEl && typeof videoEl.requestVideoFrameCallback === 'function') {
    timer = videoEl.requestVideoFrameCallback(tick);
  } else {
    timer = requestAnimationFrame(tick);
  }
}

// A start owns what it opened only while its token is still the current one. A replaced or cancelled start stops
// the stream it opened itself and never touches the video or the stream of the start that replaced it.
let token = 0;

// start(videoEl, onFrame) -> Promise<{delegate: "GPU" | "CPU"}>. Rejects with an Error whose .code says why.
// Code "cancelled": stop() or a newer start() came first; the camera this start opened is already off.
export async function start(el, onFrame) {
  stop();
  const mine = ++token;
  const current = () => mine === token;
  videoEl = el;
  handler = onFrame;
  let opened = null;
  try {
    if (!el.srcObject) { // when the screen already attached a camera, the screen owns it
      opened = await acquireCamera();
      if (!current()) throw fail('cancelled', 'The camera start was replaced');
      ownedStream = opened;
      el.srcObject = opened;
      el.muted = true;
      el.playsInline = true;
      await el.play();
      if (!current()) throw fail('cancelled', 'The camera start was replaced');
    }
    await load();
    if (!current()) throw fail('cancelled', 'The camera start was replaced');
  } catch (err) {
    release(opened, el); // a failed or stale start stops only its own stream
    throw err;
  }
  running = true;
  lastVideoTime = -1;
  stamps.length = 0;
  schedule();
  return { delegate: delegateUsed };
}

// stop(): stop looking. Turns off the camera only if start() opened it. Safe to call again and again; it also
// cancels a start that is still waiting for the permission prompt or the hand finder.
export function stop() {
  token += 1;
  running = false;
  if (timer != null && videoEl) {
    try {
      if (typeof videoEl.cancelVideoFrameCallback === 'function') videoEl.cancelVideoFrameCallback(timer);
      else cancelAnimationFrame(timer);
    } catch (err) {
      /* nothing to cancel */
    }
  }
  timer = null;
  if (ownedStream) release(ownedStream, videoEl);
  handler = null;
}

// ready() -> Promise: start loading the model early (for example when the practice screen opens).
export function ready() {
  return load();
}
