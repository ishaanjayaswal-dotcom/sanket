// Reference examples from the deaf signer's own ISLRTC clips, in the exact shape the record page downloads.
//
//   node eval/clip_recordings.mjs [--out eval/recordings/sanket-recordings-islrtc.json] [--takes 7]
//        [--fps 25] [--mode video|image] [--windows eval/cache/clip-windows.json]
//
// Input : eval/cache/frames-25/<ClipName>/NNN.jpg, stills at 25 fps (the fake camera's rate) made by ffmpeg from the
//         480p H.264 copies: ffmpeg -i eval/cache/h264/<ClipName>.mp4 -vf fps=25 -q:v 4 eval/cache/frames-25/<ClipName>/%03d.jpg
//         (`--fps 10` reads eval/cache/frames/, see eval/track_frames.mjs). <ClipName> is the part after the "/" of
//         `source` in js/data/signs.json ("W/Water.mp4" -> "Water"). Only the signs with check === "camera" are used.
// Hand finder: MediaPipe Tasks Vision 1.2.3 HandLandmarker, float16, CPU, numHands 2 and the same confidences as
//         js/engine/landmarks.js, run in installed Chrome (the same way eval/track_frames.mjs does). VIDEO mode, like the
//         app (the finder tracks the hand from frame to frame; a fresh finder per clip, timestamps at the stills' rate).
//         IMAGE mode (`--mode image`, each still on its own, what S6-prep used) gives a different hand shape on the same
//         picture: Please's live hold read 0.21 to 0.25 from every IMAGE-mode frame (DECISIONS 23).
// Landmark-to-frame conversion: MIRRORED from js/engine/landmarks.js readHands() (browser only, so it cannot be
//         imported in Node): each hand becomes {label: categoryName if "Left" or "Right" else null, score, points:
//         [[x,y,z] x21]}, x multiplied by the still's width / height (854x480: 16:9) exactly as readHands() does with
//         the video's size. After that the record page's own line is used by import:
//         frames.map((hands) => vecToPoints(normalise(hands)))   (normalise, vecToPoints from js/engine/normalise.js).
//         One change for a reference: cleanOneHanded() (below) fixes flipped Left/Right labels and double detections.
// Window: the longest run of frames that hold a hand (one-frame gaps are bridged and stored as "no hand"), so the
//         rest pose at the start and end of the clip is dropped.
// Takes (person "islrtc", signId, take, frames, seen), at least 5 per sign, default 7. There is one clip per sign, so
//         the takes differ only by WHICH part of the window they keep, the way a person's repeated takes differ by
//         where they start and stop:
//         moving sign: take k trims (s, e) frames off the start and end, from the list TRIMS (0,0) (1,0) (0,1) (1,1)
//                      (2,0) (0,2) (2,2), never keeping less than 60% of the window; the recorder then resamples.
//         still sign : first cut the window down to its steadiest half (steadyCore: the hand holds still there, the
//                      arriving and leaving frames go), then take k is a slice of 60% of that core, slid evenly from
//                      its start to its end (build_templates keeps the steadiest frame of each slice).
//         `seen` is the share of the take's frames that hold a hand, as the record page stores it.
import { createServer } from 'node:http';
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { normalise, vecToPoints, handCount, toVec, vecDistance } from '../js/engine/normalise.js';
import { cutRestPose } from './rest_pose.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const framesDir = (fps) => join(here, 'cache', fps === 10 ? 'frames' : `frames-${fps}`);
export const PERSON = 'islrtc';
export const TRIMS = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0], [0, 2], [2, 2]];
export const MIN_KEEP = 0.6;

/** The longest run of frames with a hand (gaps of `bridge` frames, one at 10 fps, bridged). Returns [from, to] inclusive, or null. */
export function handWindow(hasHand, bridge = 1) {
  const runs = [];
  let start = -1;
  let last = -1;
  for (let i = 0; i < hasHand.length; i++) {
    if (!hasHand[i]) continue;
    if (start >= 0 && i - last <= bridge + 1) { last = i; continue; }
    if (start >= 0) runs.push([start, last]);
    start = last = i;
  }
  if (start >= 0) runs.push([start, last]);
  if (!runs.length) return null;
  runs.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));
  return runs[0];
}

/** Which slices of a window become takes. frames = window length; returns [[from, to)] index pairs, `n` of them. */
export function takeSlices(length, moving, n, scale = 1) {
  const out = [];
  if (moving) {
    const minKeep = Math.max(2, Math.ceil(length * MIN_KEEP));
    for (const [t0, t1] of TRIMS) {
      const s = Math.round(t0 * scale); // trims are in frames at 10 fps; scale = fps / 10
      const e = Math.round(t1 * scale);
      if (out.length >= n) break;
      if (length - s - e >= minKeep) out.push([s, length - e]);
    }
    return out;
  }
  const size = Math.max(1, Math.round(length * MIN_KEEP));
  for (let k = 0; k < n; k++) {
    const from = n === 1 ? 0 : Math.round((k * (length - size)) / (n - 1));
    out.push([from, from + size]);
  }
  return out;
}

/**
 * One signer, one hand per sign: the finder sometimes flips Left/Right for a frame (the hand turns edge-on) or lists the
 * same hand twice. For a one-handed sign keep only the most sure hand of each frame and give it the label the signer's
 * hand has in most frames, so a reference is not mirrored by accident. Two-handed signs are left as the finder gave them.
 */
export function cleanOneHanded(raw) {
  const top = raw.map((hands) => (hands.length ? [hands.reduce((a, b) => ((b.score ?? 0) > (a.score ?? 0) ? b : a))] : []));
  const weight = { Left: 0, Right: 0 };
  for (const [h] of top) if (h && h.label) weight[h.label] += h.score ?? 1;
  const label = weight.Left > weight.Right ? 'Left' : 'Right';
  return top.map((hands) => hands.map((h) => ({ ...h, label })));
}

/**
 * The steadiest stretch of a window: half of it (at least 4 frames), where the hand moves least from frame to frame
 * (sum of the distances between neighbours, in palm sizes; a frame with no hand counts as a big jump).
 */
export function steadyCore(window) {
  const [from, to] = steadyRange(window);
  return window.slice(from, to);
}

/** Same as steadyCore, as [from, to) indexes into the window. */
export function steadyRange(window) {
  const size = Math.min(window.length, Math.max(4, Math.round(window.length * 0.5)));
  if (window.length <= size) return [0, window.length];
  const vecs = window.map((h) => toVec(normalise(h)));
  const step = vecs.slice(1).map((v, i) => (handCount(v) && handCount(vecs[i]) ? vecDistance(vecs[i], v, 63) : 5));
  let best = 0;
  let bestSum = Infinity;
  for (let a = 0; a + size <= window.length; a++) {
    let sum = 0;
    for (let i = a; i < a + size - 1; i++) sum += step[i];
    if (sum < bestSum) { bestSum = sum; best = a; }
  }
  return [best, best + size];
}

/** raw[] = per still, the hands list. Returns the takes of one sign: [{signId, take, frames, seen}]. */
export function takesFor(signId, moving, raw, n = 7, fps = 10) {
  const win = handWindow(raw.map((h) => h.length >= 1), Math.round(fps / 10));
  if (!win) return [];
  let inWin = raw.slice(win[0], win[1] + 1);
  if (!moving) inWin = steadyCore(inWin); // a still sign is judged on the hold, not on the hand arriving
  return takeSlices(inWin.length, moving, n, fps / 10).map(([a, b], i) => {
    const part = inWin.slice(a, b);
    const share = part.filter((h) => handCount(toVec(normalise(h))) >= 1).length / part.length;
    const frames = part.map((h) => vecToPoints(normalise(h)));
    // a moving take loses the arm rising into the sign and dropping out of it (DECISIONS 25, eval/rest_pose.mjs)
    return { signId, take: i + 1, frames: moving ? cutRestPose(frames) : frames, seen: Math.round(share * 100) / 100 };
  });
}

// the page that runs the hand finder, same settings as js/engine/landmarks.js
const html = `<!doctype html><meta charset=utf-8><script type=module>
import { FilesetResolver, HandLandmarker } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/vision_bundle.mjs";
const fs = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm");
const make = (runningMode) => HandLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath:
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
  delegate: "CPU" }, runningMode, numHands: 2, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5,
  minTrackingConfidence: 0.5 });
await make("IMAGE"); // loads the model once, so a failure shows before the first clip
// mirrors readHands() in js/engine/landmarks.js: x times the picture's width / height (true proportions), y and z as given
function readHands(result, aspect = 1) {
  const lm = (result && result.landmarks) || [];
  const hd = (result && (result.handedness || result.handednesses)) || [];
  const hands = [];
  for (let i = 0; i < lm.length; i++) {
    const cat = hd[i] && hd[i][0];
    hands.push({ label: cat && (cat.categoryName === "Left" || cat.categoryName === "Right") ? cat.categoryName : null,
      score: cat ? cat.score : null, points: lm[i].map((p) => [p.x * aspect, p.y, p.z]) });
  }
  return hands;
}
// one clip: VIDEO mode (what the app runs: the finder tracks the hand from frame to frame) with a fresh finder per clip
// and timestamps at the stills' rate, or IMAGE mode (each still on its own)
window.detect = async (urls, mode, fps) => {
  const hl = await make(mode === "video" ? "VIDEO" : "IMAGE");
  const out = [];
  for (let i = 0; i < urls.length; i++) {
    const bmp = await createImageBitmap(await (await fetch(urls[i])).blob());
    const res = mode === "video" ? hl.detectForVideo(bmp, Math.round((i * 1000) / fps) + 1) : hl.detect(bmp);
    out.push(readHands(res, bmp.width / bmp.height)); bmp.close();
  }
  hl.close();
  return out;
};
window.ready = true;
</script>`;

export async function detectAll(clips, fps = 10, mode = 'video') {
  const FRAMES = framesDir(fps);
  const server = createServer((req, res) => {
    if (req.url === '/') { res.setHeader('Content-Type', 'text/html'); return res.end(html); }
    const f = join(FRAMES, decodeURIComponent(req.url.slice(1)));
    if (!f.startsWith(FRAMES) || !existsSync(f)) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', 'image/jpeg');
    res.end(readFileSync(f));
  }).listen(0);
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
  const out = {};
  for (const clip of clips) {
    const files = readdirSync(join(FRAMES, clip)).filter((f) => f.endsWith('.jpg')).sort();
    out[clip] = await page.evaluate(([u, m, r]) => window.detect(u, m, r), [files.map((f) => `/${encodeURIComponent(clip)}/${f}`), mode, fps]);
  }
  await browser.close();
  server.close();
  if (errors.length) throw new Error(`page errors: ${errors.join('; ')}`);
  return out;
}

export async function run(argv, log = console.log) {
  let out = join(here, 'recordings', 'sanket-recordings-islrtc.json');
  let n = 7;
  let fps = 25; // stills per second: 10 = eval/cache/frames, any other = eval/cache/frames-<fps> (same ffmpeg line, other fps)
  let mode = 'video'; // 'video' = how the app reads the camera; 'image' = each still on its own (S6-prep's references)
  let windowsOut = join(here, 'cache', 'clip-windows.json');
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') out = argv[++i];
    else if (argv[i] === '--takes') n = Number(argv[++i]);
    else if (argv[i] === '--fps') fps = Number(argv[++i]);
    else if (argv[i] === '--mode') mode = argv[++i];
    else if (argv[i] === '--windows') windowsOut = argv[++i];
  }
  const signs = JSON.parse(readFileSync(join(here, '..', 'js', 'data', 'signs.json'), 'utf8')).filter((s) => s.check === 'camera');
  const clipOf = (s) => s.source.split('/').pop().replace(/\.mp4$/, '');
  const raw = await detectAll(signs.map(clipOf), fps, mode);
  const takes = [];
  const windows = {}; // seconds in the clip where the hands are, for eval/make_y4m.mjs (stills are 10 a second)
  for (const s of signs) {
    const r = s.hands === 2 ? raw[clipOf(s)] : cleanOneHanded(raw[clipOf(s)]);
    const win = handWindow(r.map((h) => h.length >= 1), Math.round(fps / 10));
    const t = takesFor(s.id, !!s.moving, r, n, fps);
    takes.push(...t);
    if (win) windows[s.id] = { clip: clipOf(s), from: win[0] / fps, to: (win[1] + 1) / fps };
    if (win && !s.moving) { // where the hold is, so the fake camera can keep holding the pose like a learner does
      const [a, b] = steadyRange(r.slice(win[0], win[1] + 1));
      windows[s.id].core = { from: (win[0] + a) / fps, to: (win[0] + b) / fps };
    }
    log(`${s.id.padEnd(10)} ${clipOf(s).padEnd(10)} stills ${String(r.length).padStart(3)}  hands in ${String(r.filter((h) => h.length).length).padStart(3)}`
      + `  window ${win ? `${win[0] + 1}-${win[1] + 1}` : 'none'}  takes ${t.length}  frames/take ${t.map((x) => x.frames.length).join(',')}`);
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify({ person: PERSON, takes })}\n`);
  mkdirSync(dirname(windowsOut), { recursive: true });
  writeFileSync(windowsOut, `${JSON.stringify(windows, null, 1)}\n`);
  log(`wrote ${takes.length} takes for ${signs.length} signs -> ${out}`);
  return takes;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  run(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
}
