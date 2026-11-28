// Dynamic time warping over short sequences of vecs. Pure functions, no dependencies.
import { vecDistance, SHAPE_LEN } from './normalise.js';

export const DTW_FRAMES = 30;
export const DTW_BAND = 6;

// Squash or stretch a sequence of vecs to exactly n frames by linear interpolation.
export function resample(seq, n = DTW_FRAMES) {
  const m = seq.length;
  if (m === 0) return [];
  if (m === 1) return Array.from({ length: n }, () => seq[0]);
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = (i * (m - 1)) / (n - 1);
    const lo = Math.floor(t);
    const hi = Math.min(m - 1, lo + 1);
    const f = t - lo;
    const a = seq[lo];
    const b = seq[hi];
    if (f === 0) {
      out.push(a);
      continue;
    }
    const v = new Float32Array(a.length);
    for (let k = 0; k < a.length; k++) v[k] = a[k] + (b[k] - a[k]) * f;
    out.push(v);
  }
  return out;
}

// dtw(a, b, {band, len}) -> {cost, path}
// a, b: arrays of vecs. cost: mean frame distance along the cheapest path (palm sizes).
// band: Sakoe-Chiba width in frames; len: how many numbers of each vec to compare (63 or 129).
// path: list of [i, j] frame pairs, start to end. cost is Infinity when the band leaves no path.
// dist(x, y, len): the frame distance; vecDistance (hand shape only) unless given (match.js adds the wrist path).
export function dtw(a, b, { band = DTW_BAND, len = SHAPE_LEN, dist = vecDistance } = {}) {
  const n = a.length;
  const m = b.length;
  if (!n || !m) return { cost: Infinity, path: [] };
  const D = new Float64Array(n * m).fill(Infinity);
  const L = new Int32Array(n * m);
  const from = new Int8Array(n * m); // 0 diag, 1 up (i-1), 2 left (j-1)
  const slope = m / n;
  for (let i = 0; i < n; i++) {
    const centre = i * slope;
    const jLo = Math.max(0, Math.ceil(centre - band));
    const jHi = Math.min(m - 1, Math.floor(centre + band));
    for (let j = jLo; j <= jHi; j++) {
      const d = dist(a[i], b[j], len);
      let best = Infinity;
      let bl = 0;
      let bf = 0;
      if (i === 0 && j === 0) {
        best = 0;
      } else {
        if (i > 0 && j > 0 && D[(i - 1) * m + j - 1] < best) {
          best = D[(i - 1) * m + j - 1];
          bl = L[(i - 1) * m + j - 1];
          bf = 0;
        }
        if (i > 0 && D[(i - 1) * m + j] < best) {
          best = D[(i - 1) * m + j];
          bl = L[(i - 1) * m + j];
          bf = 1;
        }
        if (j > 0 && D[i * m + j - 1] < best) {
          best = D[i * m + j - 1];
          bl = L[i * m + j - 1];
          bf = 2;
        }
      }
      if (best === Infinity) continue;
      D[i * m + j] = best + d;
      L[i * m + j] = bl + 1;
      from[i * m + j] = bf;
    }
  }
  const end = (n - 1) * m + (m - 1);
  if (D[end] === Infinity) return { cost: Infinity, path: [] };
  const path = [];
  let i = n - 1;
  let j = m - 1;
  while (true) {
    path.push([i, j]);
    if (i === 0 && j === 0) break;
    const f = from[i * m + j];
    if (f === 0) {
      i--;
      j--;
    } else if (f === 1) {
      i--;
    } else {
      j--;
    }
  }
  path.reverse();
  return { cost: D[end] / L[end], path };
}
