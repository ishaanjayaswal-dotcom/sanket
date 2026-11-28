// S0 part 1: can the MediaPipe hand finder follow the signer in each of the 30 ISLRTC clips?
// Input: eval/cache/frames/<sign>/NNN.jpg, made by ffmpeg at 10 frames a second from the H.264 480p copies
//   (for f in h264/*.mp4; ffmpeg -i $f -vf fps=10 -q:v 4 frames/<name>/%03d.jpg). Video seeking in headless Chrome
//   hangs, so the finder runs in IMAGE mode on stills. Output: eval/track-clips.json, one row per sign.
// Usage (repo root): node eval/track_frames.mjs
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("/Users/ishaanjayaswal/Data/lanes/qt-v2/usable-int/web/node_modules/playwright");
const here = dirname(fileURLToPath(import.meta.url));
const frames = join(here, "cache", "frames");
const signs = readdirSync(frames).filter((d) => !d.startsWith(".")).sort();

const html = `<!doctype html><meta charset=utf-8><script type=module>
import { FilesetResolver, HandLandmarker } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/vision_bundle.mjs";
const fs = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm");
const hl = await HandLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath:
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
  delegate: "CPU" }, runningMode: "IMAGE", numHands: 2 });
window.count = async (urls) => {
  const out = [];
  for (const u of urls) {
    const bmp = await createImageBitmap(await (await fetch(u)).blob());
    out.push(hl.detect(bmp).landmarks.length); bmp.close();
  }
  return out;
};
window.ready = true;
</script>`;

const server = createServer((req, res) => {
  if (req.url === "/") { res.setHeader("Content-Type", "text/html"); return res.end(html); }
  const f = join(frames, decodeURIComponent(req.url.slice(1)));
  if (!existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader("Content-Type", "image/jpeg"); res.end(readFileSync(f));
}).listen(0);

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => window.ready === true, null, { timeout: 120000 });

const rows = [];
for (const s of signs) {
  const files = readdirSync(join(frames, s)).filter((f) => f.endsWith(".jpg")).sort();
  const n = await page.evaluate((u) => window.count(u), files.map((f) => `/${encodeURIComponent(s)}/${f}`));
  const any = n.filter((x) => x >= 1).length, two = n.filter((x) => x >= 2).length;
  const row = { id: s, frames: n.length, any: +(any / n.length).toFixed(3), two: +(two / n.length).toFixed(3) };
  rows.push(row);
  console.log(`${s.padEnd(22)} frames ${String(n.length).padStart(3)}  any hand ${row.any}  two hands ${row.two}`);
}
await browser.close(); server.close();
writeFileSync(join(here, "track-clips.json"), JSON.stringify({ measured: new Date().toISOString(),
  method: "MediaPipe tasks-vision 1.2.3 HandLandmarker float16, CPU, IMAGE mode, numHands 2, stills at 10 fps",
  rows, errors }, null, 1));
console.log(`rows: ${rows.length}, page errors: ${errors.length}`);
