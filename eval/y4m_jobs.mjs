// Job list for eval/make_y4m.sh: where in each ISLRTC clip the hands are, plus the padding around it.
//
//   node eval/y4m_jobs.mjs [suffix]      writes eval/cache/y4m/jobs.txt and eval/cache/y4m/index.json
//
// One line per camera sign: name clip start cut hold seconds pre window. `start` is PRE seconds before the hands first
// show; a moving sign is cut `cut` seconds long, to POST seconds after the hands leave, so the looped file starts and
// ends with no hand in the picture. A still sign is cut at the end of its steady hold and that last frame is kept `hold`
// more seconds (ffmpeg tpad clone), so the hand stays in view through a 2 s capture the way a learner holds the shape.
// `seconds` is the length of the finished file.
// index.json {name: {file, seconds, pre, window}} is what journeys/camera-real.spec.mjs reads to time the capture.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const PRE = 0.4;
export const POST = 0.4;
const r2 = (x) => Math.round(x * 100) / 100;

export const HOLD = 1.8; // a still sign: the last frame of its steady hold is kept this long, like a learner holding the shape

export function jobs(windows, suffix = '') {
  return Object.entries(windows).map(([id, w]) => {
    const start = Math.max(0, w.from - PRE);
    const pre = w.from - start;
    if (w.core) { // still sign: no-hand lead-in, the hand arriving, the steady hold, then the hold frozen for HOLD s
      const seconds = pre + (w.core.to - w.from) + HOLD;
      return { name: `${id}${suffix}`, clip: w.clip, start: r2(start), cut: r2(pre + (w.core.to - w.from)), hold: HOLD, seconds: r2(seconds), pre: r2(pre), window: r2(w.core.to - w.from + HOLD) };
    }
    return { name: `${id}${suffix}`, clip: w.clip, start: r2(start), cut: r2(pre + (w.to - w.from) + POST), hold: 0, seconds: r2(pre + (w.to - w.from) + POST), pre: r2(pre), window: r2(w.to - w.from) };
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const suffix = process.argv[2] || '';
  const dir = join(here, 'cache', 'y4m');
  mkdirSync(dir, { recursive: true });
  const list = jobs(JSON.parse(readFileSync(join(here, 'cache', 'clip-windows.json'), 'utf8')), suffix);
  writeFileSync(join(dir, 'jobs.txt'), `${list.map((j) => [j.name, j.clip, j.start, j.cut, j.hold, j.seconds, j.pre, j.window].join(' ')).join('\n')}\n`);
  const indexPath = join(dir, 'index.json');
  const index = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, 'utf8')) : {};
  for (const j of list) index[j.name] = { file: `eval/cache/y4m/${j.name}.y4m`, seconds: j.seconds, pre: j.pre, window: j.window };
  writeFileSync(indexPath, `${JSON.stringify(index, null, 1)}\n`);
  console.log(`${list.length} jobs`);
}
